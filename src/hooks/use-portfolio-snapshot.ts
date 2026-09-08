"use client";

import { useEffect, useState } from "react";
import { usePortfolio, type ConfirmedPortfolio, type Holding } from "@/lib/portfolio";
import { fetchPrices, type PricePoint } from "@/lib/market-api";
import { ASSET_CLASSES, ETF_BY_CLASS, type AssetClass, type EtfInfo } from "@/lib/recommendation";

export type PortfolioRow = {
  assetClass: AssetClass;
  holding: Holding;
  etf: EtfInfo;
  price: PricePoint | null;
  currentValue: number | null;
};

export type Deviation = {
  assetClass: AssetClass;
  currentWeight: number;
  targetWeight: number;
  gap: number;
};

export type PortfolioSnapshot = {
  portfolio: ConfirmedPortfolio | null;
  rows: PortfolioRow[];
  allPricesLoaded: boolean;
  totalCurrentValue: number | null;
  totalReturnPct: number | null;
  deviations: Deviation[];
  maxAbsDeviation: number;
  isLoading: boolean;
  error: string;
  refresh: () => void;
};

const MARKET_DATA_ERROR =
  "시장 데이터를 불러오지 못했어요. 백엔드 서버(FastAPI, localhost:8000)가 실행 중인지 확인해주세요.";

export function usePortfolioSnapshot(): PortfolioSnapshot {
  const portfolio = usePortfolio();
  const [prices, setPrices] = useState<PricePoint[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!portfolio) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const tickers = ASSET_CLASSES.map((assetClass) => portfolio!.holdings[assetClass].ticker);
        const result = await fetchPrices(tickers);
        if (!cancelled) setPrices(result);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : MARKET_DATA_ERROR);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [portfolio, refreshKey]);

  const refresh = () => setRefreshKey((k) => k + 1);

  if (!portfolio) {
    return {
      portfolio: null,
      rows: [],
      allPricesLoaded: false,
      totalCurrentValue: null,
      totalReturnPct: null,
      deviations: [],
      maxAbsDeviation: 0,
      isLoading,
      error,
      refresh,
    };
  }

  const priceByTicker = new Map((prices ?? []).map((p) => [p.ticker, p]));
  const rows: PortfolioRow[] = ASSET_CLASSES.map((assetClass) => {
    const holding = portfolio.holdings[assetClass];
    const etf = ETF_BY_CLASS[assetClass];
    const price = priceByTicker.get(holding.ticker) ?? null;
    const currentValue = price ? holding.quantity * price.priceKRW : null;
    return { assetClass, holding, etf, price, currentValue };
  });

  const allPricesLoaded = Boolean(prices) && rows.every((r) => r.currentValue !== null);
  const totalCurrentValue = allPricesLoaded
    ? rows.reduce((sum, r) => sum + (r.currentValue ?? 0), 0)
    : null;
  const totalReturnPct =
    totalCurrentValue !== null
      ? ((totalCurrentValue - portfolio.initialAmount) / portfolio.initialAmount) * 100
      : null;

  const deviations: Deviation[] = allPricesLoaded
    ? rows.map((r) => {
        const currentWeight = ((r.currentValue ?? 0) / (totalCurrentValue ?? 1)) * 100;
        const targetWeight = portfolio.weights[r.assetClass];
        return {
          assetClass: r.assetClass,
          currentWeight,
          targetWeight,
          gap: currentWeight - targetWeight,
        };
      })
    : [];
  const maxAbsDeviation = deviations.length
    ? Math.max(...deviations.map((d) => Math.abs(d.gap)))
    : 0;

  return {
    portfolio,
    rows,
    allPricesLoaded,
    totalCurrentValue,
    totalReturnPct,
    deviations,
    maxAbsDeviation,
    isLoading,
    error,
    refresh,
  };
}
