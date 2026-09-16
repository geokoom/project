"use client";

import { useEffect, useState } from "react";
import { getRebalancingSettings, saveRebalancingSettings } from "@/app/actions/rebalancing-settings";
import { DEFAULT_REBALANCING_SETTINGS, type RebalancingSettings } from "@/lib/rebalancing";

export function useRebalancingSettings(): {
  settings: RebalancingSettings;
  updateSettings: (patch: Partial<RebalancingSettings>) => void;
  isLoading: boolean;
} {
  const [settings, setSettings] = useState<RebalancingSettings>(DEFAULT_REBALANCING_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getRebalancingSettings().then((result) => {
      if (!cancelled) {
        setSettings(result);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 입력할 때마다 바로 화면에 반영되도록 낙관적으로 갱신하고, 저장은 백그라운드로 보낸다.
  function updateSettings(patch: Partial<RebalancingSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveRebalancingSettings(next);
  }

  return { settings, updateSettings, isLoading };
}
