"use client";

import { useMemo, useState } from "react";
import {
  ASSET_CLASSES,
  ASSET_CLASS_BY_TICKER,
  CLASS_LABELS,
  ETF_INFO_BY_TICKER,
  type AssetClass,
} from "@/lib/recommendation";

type CorrelationHeatmapProps = {
  tickers: string[];
  matrix: number[][];
  weights: Record<string, number>;
};

function cellStyle(value: number): { background: string; color: string } {
  const alpha = Math.min(1, Math.abs(value));
  const background = value >= 0 ? `rgba(225, 29, 72, ${alpha})` : `rgba(2, 132, 199, ${alpha})`;
  const color = alpha > 0.55 ? "#ffffff" : "#525252";
  return { background, color };
}

/** 자산군 쌍의 상관계수를, 그 안에 담긴 종목쌍의 상관계수를 포트폴리오 비중으로
 * 가중평균해서 구한다. 대각선(같은 자산군)은 자기 자신과의 쌍(항상 1.0)을 빼고
 * 그 자산군 안 종목들끼리의 평균 상관계수를 보여준다 — 내부가 얼마나 한 방향으로
 * 몰려 움직이는지를 나타낸다. */
function aggregateByClass(
  tickers: string[],
  matrix: number[][],
  weights: Record<string, number>
): { classes: AssetClass[]; matrix: number[][] } {
  const tickerIndex = new Map(tickers.map((t, i) => [t, i]));
  const classes = ASSET_CLASSES.filter((c) => tickers.some((t) => ASSET_CLASS_BY_TICKER[t] === c));
  const tickersByClass = new Map(
    classes.map((c) => [c, tickers.filter((t) => ASSET_CLASS_BY_TICKER[t] === c)])
  );

  const classMatrix = classes.map((rowClass) =>
    classes.map((colClass) => {
      let weightedSum = 0;
      let weightSum = 0;
      for (const rowTicker of tickersByClass.get(rowClass)!) {
        for (const colTicker of tickersByClass.get(colClass)!) {
          if (rowClass === colClass && rowTicker === colTicker) continue;
          const w = (weights[rowTicker] ?? 0) * (weights[colTicker] ?? 0);
          weightedSum += matrix[tickerIndex.get(rowTicker)!][tickerIndex.get(colTicker)!] * w;
          weightSum += w;
        }
      }
      return weightSum > 0 ? weightedSum / weightSum : 1;
    })
  );

  return { classes, matrix: classMatrix };
}

function HeatmapTable({
  labels,
  titles,
  matrix,
}: {
  labels: string[];
  titles: string[];
  matrix: number[][];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-[3px] text-center">
        <thead>
          <tr>
            <th className="w-16" />
            {labels.map((label, i) => (
              <th
                key={label + i}
                title={titles[i]}
                className="w-11 whitespace-nowrap px-1 py-1 text-[10px] font-medium text-neutral-500"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((rowLabel, i) => (
            <tr key={rowLabel + i}>
              <th
                title={titles[i]}
                className="whitespace-nowrap px-2 py-1 text-right text-[10px] font-medium text-neutral-500"
              >
                {rowLabel}
              </th>
              {matrix[i]?.map((value, j) => {
                const { background, color } = cellStyle(value);
                return (
                  <td
                    key={labels[j] + j}
                    title={`${rowLabel} vs ${labels[j]}: ${value.toFixed(2)}`}
                    className="h-11 w-11 rounded-sm text-[11px] font-semibold"
                    style={{ background, color }}
                  >
                    {value.toFixed(2)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CorrelationHeatmap({ tickers, matrix, weights }: CorrelationHeatmapProps) {
  const [view, setView] = useState<"class" | "ticker">("class");

  const classAggregate = useMemo(
    () => aggregateByClass(tickers, matrix, weights),
    [tickers, matrix, weights]
  );

  if (tickers.length === 0) {
    return <p className="py-10 text-center text-sm text-neutral-400">표시할 데이터가 없어요.</p>;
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

      {view === "class" ? (
        <HeatmapTable
          labels={classAggregate.classes.map((c) => CLASS_LABELS[c])}
          titles={classAggregate.classes.map((c) => CLASS_LABELS[c])}
          matrix={classAggregate.matrix}
        />
      ) : (
        <HeatmapTable
          labels={tickers}
          titles={tickers.map((t) => ETF_INFO_BY_TICKER[t]?.name ?? t)}
          matrix={matrix}
        />
      )}
    </div>
  );
}
