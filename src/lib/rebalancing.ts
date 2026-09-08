import { useSyncExternalStore } from "react";

export type RebalancingStatus = "normal" | "watch" | "action";

export const STATUS_STYLES: Record<
  RebalancingStatus,
  { label: string; badge: string; bar: string }
> = {
  normal: { label: "정상", badge: "bg-emerald-100 text-emerald-700", bar: "bg-emerald-500" },
  watch: { label: "주의", badge: "bg-amber-100 text-amber-700", bar: "bg-amber-500" },
  action: {
    label: "리밸런싱 필요",
    badge: "bg-rose-100 text-rose-700",
    bar: "bg-rose-500",
  },
};

export function getRebalancingStatus(maxAbsDeviationPct: number): RebalancingStatus {
  if (maxAbsDeviationPct <= 5) return "normal";
  if (maxAbsDeviationPct <= 10) return "watch";
  return "action";
}

// ---------------------------------------------------------------------------
// 임계값 설정
// ---------------------------------------------------------------------------

export type ThresholdMethod = "absolute" | "relative";
export type ThresholdScope = "perClass" | "portfolio";
export type AlertFrequency = "daily" | "weekly";

export type RebalancingSettings = {
  method: ThresholdMethod;
  threshold: number; // absolute: %p 단위, relative: 목표 비중 대비 % 단위
  scope: ThresholdScope;
  alertFrequency: AlertFrequency;
  alertEmail: boolean;
  alertPush: boolean;
};

export const DEFAULT_REBALANCING_SETTINGS: RebalancingSettings = {
  method: "absolute",
  threshold: 5,
  scope: "perClass",
  alertFrequency: "weekly",
  alertEmail: true,
  alertPush: false,
};

const SETTINGS_KEY = "quantfolio_rebalancing_settings";

export function saveRebalancingSettings(settings: RebalancingSettings): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  window.dispatchEvent(new StorageEvent("storage", { key: SETTINGS_KEY }));
}

let cachedSettingsRaw: string | null = null;
let cachedSettings: RebalancingSettings = DEFAULT_REBALANCING_SETTINGS;

export function getRebalancingSettings(): RebalancingSettings {
  if (typeof window === "undefined") return DEFAULT_REBALANCING_SETTINGS;
  const raw = window.localStorage.getItem(SETTINGS_KEY);
  if (raw !== cachedSettingsRaw) {
    cachedSettingsRaw = raw;
    try {
      cachedSettings = raw
        ? { ...DEFAULT_REBALANCING_SETTINGS, ...(JSON.parse(raw) as RebalancingSettings) }
        : DEFAULT_REBALANCING_SETTINGS;
    } catch {
      cachedSettings = DEFAULT_REBALANCING_SETTINGS;
    }
  }
  return cachedSettings;
}

function subscribe(key: string) {
  return (onChange: () => void): (() => void) => {
    const handler = (e: StorageEvent) => {
      if (!e.key || e.key === key) onChange();
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  };
}

export function useRebalancingSettings(): RebalancingSettings {
  return useSyncExternalStore(
    subscribe(SETTINGS_KEY),
    getRebalancingSettings,
    () => DEFAULT_REBALANCING_SETTINGS
  );
}

/** 자산군의 이탈이 설정된 임계값을 넘었는지 판단한다. */
export function isBreached(
  deviationPct: number,
  targetWeight: number,
  settings: RebalancingSettings
): boolean {
  if (settings.method === "absolute") {
    return Math.abs(deviationPct) > settings.threshold;
  }
  if (targetWeight <= 0) return false;
  const relativeDeviation = (Math.abs(deviationPct) / targetWeight) * 100;
  return relativeDeviation > settings.threshold;
}

// ---------------------------------------------------------------------------
// 리밸런싱 히스토리
// ---------------------------------------------------------------------------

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

export function getRebalancingHistory(): RebalancingHistoryEntry[] {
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

export function addRebalancingHistoryEntry(
  entry: Omit<RebalancingHistoryEntry, "id">
): void {
  if (typeof window === "undefined") return;
  const next = [{ ...entry, id: crypto.randomUUID() }, ...getRebalancingHistory()].slice(
    0,
    MAX_HISTORY_ENTRIES
  );
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  window.dispatchEvent(new StorageEvent("storage", { key: HISTORY_KEY }));
}

export function useRebalancingHistory(): RebalancingHistoryEntry[] {
  return useSyncExternalStore(subscribe(HISTORY_KEY), getRebalancingHistory, () => EMPTY_HISTORY);
}

// ---------------------------------------------------------------------------
// 임계값 설계: 비용-리스크 트레이드오프 (PRD 보완 §3)
// ---------------------------------------------------------------------------

/** 매수/매도 시 가정하는 거래비용률(수수료+슬리피지 근사치). */
export const TRADING_COST_RATE = 0.0015;

/**
 * 실제 과거 시계열로 임계값별 최적 리밸런싱 빈도를 백테스트하려면 별도의
 * 히스토리컬 데이터 파이프라인이 필요하다 (PRD 보완 §7). 아직 그 계층이
 * 없으므로, 여기서는 "임계값이 좁을수록 리밸런싱이 잦아지고 거래비용이
 * 늘어난다"는 정성적 관계를 대표적인 가정으로 정량화한 예시 모델을 쓴다.
 */
export type TradeoffRow = {
  threshold: number;
  estimatedAnnualRebalances: number;
  estimatedAnnualCost: number;
  avgAllowedDeviation: number;
};

const TRADEOFF_CALIBRATION_CONSTANT = 30; // threshold=5%p일 때 연 6회 근사
const AVG_TRADE_FRACTION_PER_REBALANCE = 0.15; // 1회 리밸런싱 시 포트폴리오의 약 15%가 매매된다고 가정

export function getThresholdTradeoffTable(
  totalPortfolioValue: number,
  thresholds: number[] = [3, 5, 8, 10, 15]
): TradeoffRow[] {
  return thresholds.map((threshold) => {
    const estimatedAnnualRebalances = Math.max(
      1,
      Math.round(TRADEOFF_CALIBRATION_CONSTANT / threshold)
    );
    const tradedValuePerRebalance = totalPortfolioValue * AVG_TRADE_FRACTION_PER_REBALANCE;
    const estimatedAnnualCost =
      estimatedAnnualRebalances * tradedValuePerRebalance * TRADING_COST_RATE;
    return {
      threshold,
      estimatedAnnualRebalances,
      estimatedAnnualCost,
      avgAllowedDeviation: threshold,
    };
  });
}
