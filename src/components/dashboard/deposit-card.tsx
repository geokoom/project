"use client";

import { useState } from "react";
import { savePortfolio } from "@/app/actions/portfolio";
import { formatKRW } from "@/lib/onboarding";
import type { ConfirmedPortfolio, Holding } from "@/lib/portfolio";
import { ASSET_CLASSES, type AssetClass } from "@/lib/recommendation";
import type { PortfolioRow } from "@/hooks/use-portfolio-snapshot";

function parseDigits(value: string): number {
  const digitsOnly = value.replace(/[^0-9]/g, "");
  return digitsOnly ? Number(digitsOnly) : 0;
}

type DepositCardProps = {
  portfolio: ConfirmedPortfolio;
  rows: PortfolioRow[];
  allPricesLoaded: boolean;
  onDeposited: () => void;
};

/** 입금액을 목표 비중대로 자산군에 나누고, 각 자산군 안에서는 보유 종목 수만큼
 * 균등분산해서 추가 매수한다 — recommend 페이지의 최초 확정 매수와 같은 규칙. */
function buildDepositedHoldings(
  portfolio: ConfirmedPortfolio,
  rows: PortfolioRow[],
  depositAmount: number
): Record<AssetClass, Holding[]> {
  const holdings = {} as Record<AssetClass, Holding[]>;
  for (const assetClass of ASSET_CLASSES) {
    const classRows = rows.filter((r) => r.assetClass === assetClass);
    const classDepositValue = (portfolio.weights[assetClass] / 100) * depositAmount;
    const perTickerValue = classDepositValue / classRows.length;
    holdings[assetClass] = classRows.map((r) => {
      if (!r.price) throw new Error(`${r.holding.ticker} 시세를 찾을 수 없습니다.`);
      return {
        ticker: r.holding.ticker,
        quantity: r.holding.quantity + perTickerValue / r.price.priceKRW,
        purchasePrice: r.price.priceKRW,
      };
    });
  }
  return holdings;
}

export function DepositCard({ portfolio, rows, allPricesLoaded, onDeposited }: DepositCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [amount, setAmount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleDeposit() {
    if (amount <= 0 || !allPricesLoaded) return;
    setIsSubmitting(true);
    setError("");
    try {
      const holdings = buildDepositedHoldings(portfolio, rows, amount);
      await savePortfolio({
        ...portfolio,
        initialAmount: portfolio.initialAmount + amount,
        holdings,
      });
      setAmount(0);
      setIsOpen(false);
      onDeposited();
    } catch (err) {
      setError(err instanceof Error ? err.message : "입금을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
      >
        + 추가 입금
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white/80 p-6 shadow-sm backdrop-blur">
      <h2 className="text-sm font-semibold text-neutral-900">추가 입금</h2>
      <p className="mt-1 text-xs text-neutral-500">
        입금액을 지금의 목표 비중대로 각 자산군에 나눠서 바로 매수해요.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={amount ? formatKRW(amount) : ""}
            onChange={(e) => setAmount(parseDigits(e.target.value))}
            autoFocus
            className="w-40 rounded-lg border border-neutral-300 px-3.5 py-2.5 pr-10 text-sm text-neutral-900 outline-none focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900"
          />
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-neutral-400">
            원
          </span>
        </div>
        <button
          type="button"
          onClick={handleDeposit}
          disabled={amount <= 0 || !allPricesLoaded || isSubmitting}
          className="rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-400"
        >
          {isSubmitting ? "처리 중..." : "입금하기"}
        </button>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="text-sm text-neutral-500 hover:text-neutral-700"
        >
          취소
        </button>
      </div>
      {!allPricesLoaded && (
        <p className="mt-2 text-xs text-neutral-400">시세를 불러오는 중이에요...</p>
      )}
      {error && <p className="mt-2 text-xs text-rose-500">{error}</p>}
    </div>
  );
}
