"use client";

import { useSyncExternalStore } from "react";

// 임계값 설정과 달리 히스토리는 아직 localStorage에 남아있다 (rebalancing_settings와
// 별개로 DB 이관은 다음 단계 — src/lib/rebalancing.ts가 서버 액션에서도 import되므로
// useSyncExternalStore를 쓰는 이 코드는 클라이언트 전용 파일로 분리해뒀다).

export type RebalancingHistoryEntry = {
  id: string;
  executedAt: string;
  reason: string;
  maxDeviationPct: number;
  executed: boolean;
};

const HISTORY_KEY = "quantfolio_rebalancing_history";
const MAX_HISTORY_ENTRIES = 20;

// Stable empty-array reference: useSyncExternalStore compares snapshots with
// Object.is, so a fresh `[]` literal on every call would look like a change
// every render and trigger React's "getServerSnapshot should be cached" loop.
const EMPTY_HISTORY: RebalancingHistoryEntry[] = [];

let cachedHistoryRaw: string | null = null;
let cachedHistory: RebalancingHistoryEntry[] = EMPTY_HISTORY;

function getRebalancingHistory(): RebalancingHistoryEntry[] {
  if (typeof window === "undefined") return EMPTY_HISTORY;
  const raw = window.localStorage.getItem(HISTORY_KEY);
  if (raw !== cachedHistoryRaw) {
    cachedHistoryRaw = raw;
    try {
      cachedHistory = raw ? (JSON.parse(raw) as RebalancingHistoryEntry[]) : EMPTY_HISTORY;
    } catch {
      cachedHistory = EMPTY_HISTORY;
    }
  }
  return cachedHistory;
}

export function addRebalancingHistoryEntry(entry: Omit<RebalancingHistoryEntry, "id">): void {
  if (typeof window === "undefined") return;
  const next = [{ ...entry, id: crypto.randomUUID() }, ...getRebalancingHistory()].slice(
    0,
    MAX_HISTORY_ENTRIES
  );
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  window.dispatchEvent(new StorageEvent("storage", { key: HISTORY_KEY }));
}

function subscribe(onChange: () => void): () => void {
  const handler = (e: StorageEvent) => {
    if (!e.key || e.key === HISTORY_KEY) onChange();
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

export function useRebalancingHistory(): RebalancingHistoryEntry[] {
  return useSyncExternalStore(subscribe, getRebalancingHistory, () => EMPTY_HISTORY);
}
