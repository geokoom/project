"use client";

import { useEffect, useState } from "react";
import { usePortfolio } from "@/hooks/use-portfolio";
import type { ConfirmedPortfolio, Holding } from "@/lib/portfolio";
import { fetchPrices, type PricePoint } from "@/lib/market-api";
import { ASSET_CLASSES, ETF_INFO_BY_TICKER, type AssetClass, type EtfInfo } from "@/lib/recommendation";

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

function allHoldings(portfolio: ConfirmedPortfolio): { assetClass: AssetClass; holding: Holding }[] {
  return ASSET_CLASSES.flatMap((assetClass) =>
    portfolio.holdings[assetClass].map((holding) => ({ assetClass, holding }))
  );
}

export function usePortfolioSnapshot(): PortfolioSnapshot {
  const { portfolio, refetch: refetchPortfolio } = usePortfolio();
  const [prices, setPrices] = useState<PricePoint[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!portfolio) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const tickers = allHoldings(portfolio!).map(({ holding }) => holding.ticker);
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
  }, [portfolio]);

  const refresh = () => refetchPortfolio();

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
  const rows: PortfolioRow[] = allHoldings(portfolio).map(({ assetClass, holding }) => {
    const etf = ETF_INFO_BY_TICKER[holding.ticker];
    const price = priceByTicker.get(holding.ticker) ?? null;
    const currentValue = price ? holding.quantity * price.priceKRW : null;
    return { assetClass, holding, etf, price, currentValue };
  });

  const allPricesLoaded = Boolean(prices) && rows.length > 0 && rows.every((r) => r.currentValue !== null);
  const totalCurrentValue = allPricesLoaded
    ? rows.reduce((sum, r) => sum + (r.currentValue ?? 0), 0)
    : null;
  const totalReturnPct =
    totalCurrentValue !== null
      ? ((totalCurrentValue - portfolio.initialAmount) / portfolio.initialAmount) * 100
      : null;

  // 이탈율은 종목이 아니라 자산군 기준(위험 선호도로 설계한 목표 배분)이므로,
  // 자산군 내 여러 종목의 현재가치를 합산해서 자산군 단위로 비교한다.
  const deviations: Deviation[] = allPricesLoaded
    ? ASSET_CLASSES.map((assetClass) => {
        const classValue = rows
          .filter((r) => r.assetClass === assetClass)
          .reduce((sum, r) => sum + (r.currentValue ?? 0), 0);
        const currentWeight = (classValue / (totalCurrentValue ?? 1)) * 100;
        const targetWeight = portfolio.weights[assetClass];
        return { assetClass, currentWeight, targetWeight, gap: currentWeight - targetWeight };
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
