import { useSyncExternalStore } from "react";
import type { AllocationWeights, AssetClass, OptimizationMethod } from "@/lib/recommendation";

export type Holding = {
  ticker: string;
  quantity: number;
  purchasePrice: number;
};

export type ConfirmedPortfolio = {
  method: OptimizationMethod;
  weights: AllocationWeights;
  initialAmount: number;
  confirmedAt: string;
  holdings: Record<AssetClass, Holding>;
  lastRebalancedAt?: string;
};

const PORTFOLIO_KEY = "quantfolio_portfolio";

export function savePortfolio(portfolio: ConfirmedPortfolio): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(portfolio));
  window.dispatchEvent(new StorageEvent("storage", { key: PORTFOLIO_KEY }));
}

let cachedRaw: string | null = null;
let cachedPortfolio: ConfirmedPortfolio | null = null;

export function getPortfolio(): ConfirmedPortfolio | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(PORTFOLIO_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedPortfolio = raw ? (JSON.parse(raw) as ConfirmedPortfolio) : null;
    } catch {
      cachedPortfolio = null;
    }
  }
  return cachedPortfolio;
}

function subscribeToPortfolio(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function usePortfolio(): ConfirmedPortfolio | null {
  return useSyncExternalStore(subscribeToPortfolio, getPortfolio, () => null);
}
