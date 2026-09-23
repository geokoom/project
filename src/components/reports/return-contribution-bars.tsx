"use client";

import { useMemo, useState } from "react";
import { ASSET_CLASSES, ASSET_CLASS_BY_TICKER, CLASS_LABELS, ETF_INFO_BY_TICKER } from "@/lib/recommendation";
import type { ReturnContributionAsset } from "@/lib/market-api";

type BarItem = { key: string; label: string; contribution: number };

// 종목별 기여도는 그대로 더하면 포트폴리오 전체 기여도가 되는 구조라, 자산군별로
// 합산해도 정보 손실 없이 "어느 자산군이 수익률을 얼마나 밀어올렸는지"를 보여준다.
function aggregateByClass(assets: ReturnContributionAsset[]): BarItem[] {
  const totals = new Map<string, number>();
  for (const a of assets) {
    const assetClass = ASSET_CLASS_BY_TICKER[a.ticker];
    if (!assetClass) continue;
    totals.set(assetClass, (totals.get(assetClass) ?? 0) + a.contribution);
  }
  return ASSET_CLASSES.filter((c) => totals.has(c)).map((c) => ({
    key: c,
    label: CLASS_LABELS[c],
    contribution: totals.get(c)!,
  }));
}

function BarList({ items }: { items: BarItem[] }) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-neutral-400">표시할 데이터가 없어요.</p>;
  }

  const maxAbs = Math.max(0.01, ...items.map((i) => Math.abs(i.contribution)));
  const sorted = [...items].sort((a, b) => b.contribution - a.contribution);

  return (
    <div className="flex flex-col gap-2.5">
      {sorted.map((item) => {
        const widthPct = (Math.abs(item.contribution) / maxAbs) * 50;
        const isPositive = item.contribution >= 0;
        return (
          <div key={item.key} className="flex items-center gap-3 text-sm">
            <span className="w-28 shrink-0 truncate text-neutral-600" title={item.label}>
              {item.label}
            </span>
            <div className="relative h-4 flex-1">
              <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-neutral-300" />
              <div
                className={`absolute top-0 h-4 rounded-sm ${isPositive ? "bg-rose-500" : "bg-sky-500"}`}
                style={
                  isPositive
                    ? { left: "50%", width: `${widthPct}%` }
                    : { right: "50%", width: `${widthPct}%` }
                }
              />
            </div>
            <span
              className={`w-16 shrink-0 text-right font-semibold ${
                isPositive ? "text-rose-500" : "text-sky-600"
              }`}
            >
              {isPositive ? "+" : ""}
              {item.contribution.toFixed(2)}%p
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ReturnContributionBars({ assets }: { assets: ReturnContributionAsset[] }) {
  const [view, setView] = useState<"class" | "ticker">("class");

  const classItems = useMemo(() => aggregateByClass(assets), [assets]);
  const tickerItems = useMemo<BarItem[]>(
    () =>
      assets.map((a) => ({
        key: a.ticker,
        label: ETF_INFO_BY_TICKER[a.ticker]?.name ?? a.ticker,
        contribution: a.contribution,
      })),
    [assets]
  );

  if (assets.length === 0) {
    return <p className="py-6 text-center text-sm text-neutral-400">표시할 데이터가 없어요.</p>;
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <div className="inline-flex rounded-lg border border-neutral-200 p-0.5 text-xs">
          {(
            [
              { value: "class", label: "자산군별" },
              { value: "ticker", label: "종목별" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setView(opt.value)}
              className={`rounded-md px-3 py-1.5 font-semibold transition-colors ${
                view === opt.value
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <BarList items={view === "class" ? classItems : tickerItems} />
    </div>
  );
}
