"use client";

import { useEffect, useState } from "react";
import { fetchPortfolioHealth, type PortfolioHealthResult } from "@/lib/market-api";
import { ASSET_CLASSES } from "@/lib/recommendation";
import type { ConfirmedPortfolio } from "@/lib/portfolio";

export type PortfolioHealth = {
  data: PortfolioHealthResult | null;
  isLoading: boolean;
  error: string;
};

export function usePortfolioHealth(portfolio: ConfirmedPortfolio | null): PortfolioHealth {
  const [data, setData] = useState<PortfolioHealthResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!portfolio) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const tickers: string[] = [];
        const weights: Record<string, number> = {};
        for (const assetClass of ASSET_CLASSES) {
          const holdings = portfolio!.holdings[assetClass];
          const classWeight = portfolio!.weights[assetClass];
          for (const holding of holdings) {
            tickers.push(holding.ticker);
            weights[holding.ticker] = classWeight / holdings.length;
          }
        }
        const result = await fetchPortfolioHealth({ tickers, weights });
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "포트폴리오 건강도를 계산하지 못했어요."
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [portfolio]);

  return { data, isLoading, error };
}
