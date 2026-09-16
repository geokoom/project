"use client";

import { useEffect, useState } from "react";
import {
  fetchPortfolioHealth,
  fetchRiskContribution,
  fetchReturnContribution,
  type PortfolioHealthResult,
  type RiskContributionResult,
  type ReturnContributionResult,
} from "@/lib/market-api";
import { ASSET_CLASSES } from "@/lib/recommendation";
import type { ConfirmedPortfolio } from "@/lib/portfolio";

function tickersAndWeights(portfolio: ConfirmedPortfolio) {
  const tickers: string[] = [];
  const weights: Record<string, number> = {};
  for (const assetClass of ASSET_CLASSES) {
    const holdings = portfolio.holdings[assetClass];
    const classWeight = portfolio.weights[assetClass] / 100;
    for (const holding of holdings) {
      tickers.push(holding.ticker);
      weights[holding.ticker] = classWeight / holdings.length;
    }
  }
  return { tickers, weights };
}

export type PortfolioReport = {
  tickers: string[];
  weights: Record<string, number>;
  correlation: PortfolioHealthResult | null;
  riskContribution: RiskContributionResult | null;
  returnContribution: ReturnContributionResult | null;
  isLoading: boolean;
  error: string;
};

export function usePortfolioReport(portfolio: ConfirmedPortfolio | null): PortfolioReport {
  const [correlation, setCorrelation] = useState<PortfolioHealthResult | null>(null);
  const [riskContribution, setRiskContribution] = useState<RiskContributionResult | null>(null);
  const [returnContribution, setReturnContribution] = useState<ReturnContributionResult | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!portfolio) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const { tickers, weights } = tickersAndWeights(portfolio!);
        const [corr, risk, ret] = await Promise.all([
          fetchPortfolioHealth({ tickers, weights }),
          fetchRiskContribution({ tickers, weights }),
          fetchReturnContribution({ tickers, weights }),
        ]);
        if (cancelled) return;
        setCorrelation(corr);
        setRiskContribution(risk);
        setReturnContribution(ret);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "분석 리포트를 계산하지 못했어요. 백엔드 서버가 실행 중인지 확인해주세요."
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

  const { tickers, weights } = portfolio
    ? tickersAndWeights(portfolio)
    : { tickers: [], weights: {} };

  return {
    tickers,
    weights,
    correlation,
    riskContribution,
    returnContribution,
    isLoading,
    error,
  };
}
