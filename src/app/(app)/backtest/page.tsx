"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePortfolio } from "@/lib/portfolio";
import { ASSET_CLASSES, ETF_BY_CLASS } from "@/lib/recommendation";
import {
  fetchBacktest,
  fetchRebalanceComparison,
  type BacktestResult,
  type BenchmarkKey,
  type FrequencyCompareRow,
  type RebalanceFrequency,
} from "@/lib/market-api";
import { TimeSeriesChart } from "@/components/charts/time-series-chart";
import { MetricsTable } from "@/components/backtest/metrics-table";

const REBALANCE_LABELS: Record<RebalanceFrequency, string> = {
  none: "무리밸런싱",
  quarterly: "분기",
  semiannual: "반기",
  annual: "연간",
};

const BENCHMARK_LABELS: Record<BenchmarkKey, string> = {
  kospi: "코스피",
  sp500: "S&P500",
};

function tickersAndWeights(portfolio: NonNullable<ReturnType<typeof usePortfolio>>) {
  const tickers = ASSET_CLASSES.map((ac) => ETF_BY_CLASS[ac].ticker);
  const weights: Record<string, number> = {};
  for (const ac of ASSET_CLASSES) {
    weights[ETF_BY_CLASS[ac].ticker] = portfolio.weights[ac] / 100;
  }
  return { tickers, weights };
}

export default function BacktestPage() {
  const portfolio = usePortfolio();

  if (!portfolio) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-10 text-center shadow-sm backdrop-blur">
        <h1 className="text-lg font-semibold text-neutral-900">
          아직 확정된 포트폴리오가 없어요
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          백테스트를 보려면 먼저 포트폴리오를 확정해주세요.
        </p>
        <Link
          href="/recommend"
          className="mt-6 inline-block rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          포트폴리오 추천 보기
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold text-neutral-900">백테스트</h1>
        <p className="text-sm text-neutral-500">
          내 포트폴리오가 과거 시장에서 어떻게 움직였을지 검증해요.
        </p>
      </div>

      <BacktestTab portfolio={portfolio} />
    </div>
  );
}

function BacktestTab({ portfolio }: { portfolio: NonNullable<ReturnType<typeof usePortfolio>> }) {
  const [years, setYears] = useState(5);
  const [rebalanceFreq, setRebalanceFreq] = useState<RebalanceFrequency>("quarterly");
  const [benchmark, setBenchmark] = useState<BenchmarkKey>("kospi");
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [freqComparison, setFreqComparison] = useState<FrequencyCompareRow[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const { tickers, weights } = useMemo(() => tickersAndWeights(portfolio), [portfolio]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const [backtestResult, comparison] = await Promise.all([
          fetchBacktest({ tickers, weights, years, rebalanceFreq, benchmark }),
          fetchRebalanceComparison({ tickers, weights, years }),
        ]);
        if (cancelled) return;
        setResult(backtestResult);
        setFreqComparison(comparison);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "백테스트를 계산하지 못했어요. 백엔드 서버가 실행 중인지 확인해주세요."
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickers.join(","), years, rebalanceFreq, benchmark]);

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <div className="flex flex-wrap gap-6">
          <div>
            <p className="mb-2 text-xs font-medium text-neutral-500">기간</p>
            <div className="flex gap-1.5">
              {[1, 3, 5, 10].map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setYears(y)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    years === y
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                  }`}
                >
                  {y}년
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-neutral-500">리밸런싱 주기</p>
            <div className="flex gap-1.5">
              {(Object.keys(REBALANCE_LABELS) as RebalanceFrequency[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setRebalanceFreq(f)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    rebalanceFreq === f
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                  }`}
                >
                  {REBALANCE_LABELS[f]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-neutral-500">벤치마크</p>
            <div className="flex gap-1.5">
              {(Object.keys(BENCHMARK_LABELS) as BenchmarkKey[]).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBenchmark(b)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    benchmark === b
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                  }`}
                >
                  {BENCHMARK_LABELS[b]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-4 text-xs text-neutral-400">
          최근 {years}년만 보면 그 구간의 상승/하락장 편향이 결과에 그대로 반영돼요. 기간을
          바꿔가며 성과가 얼마나 달라지는지 함께 확인해보세요.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-600">
          {error}
        </div>
      )}

      {isLoading && !result && (
        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-10 text-center text-sm text-neutral-400 shadow-sm backdrop-blur">
          과거 시세로 백테스트를 계산하는 중이에요...
        </div>
      )}

      {result && (
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <h2 className="text-base font-semibold text-neutral-900">누적수익률</h2>
            <p className="mt-1 text-sm text-neutral-500">
              포트폴리오 vs {BENCHMARK_LABELS[benchmark]} (시작 시점 = 1.0)
            </p>
            <div className="mt-4">
              <TimeSeriesChart
                series={[
                  {
                    label: "포트폴리오",
                    color: "#4f46e5",
                    points: result.series.map((p) => ({ date: p.date, value: p.portfolio })),
                  },
                  {
                    label: BENCHMARK_LABELS[benchmark],
                    color: "#a3a3a3",
                    points: result.series.map((p) => ({ date: p.date, value: p.benchmark })),
                  },
                ]}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <h2 className="text-base font-semibold text-neutral-900">성과지표</h2>
            <div className="mt-4">
              <MetricsTable
                portfolio={result.portfolioMetrics}
                benchmark={result.benchmarkMetrics}
                benchmarkLabel={BENCHMARK_LABELS[benchmark]}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <h2 className="text-base font-semibold text-neutral-900">롤링 샤프지수 (60일)</h2>
            <p className="mt-1 text-sm text-neutral-500">
              특정 구간 하나가 아니라 시간에 따라 성과가 얼마나 안정적이었는지 보여줘요.
            </p>
            <div className="mt-4">
              <TimeSeriesChart
                series={[
                  {
                    label: "롤링 샤프",
                    color: "#059669",
                    points: result.rollingSharpe.map((p) => ({ date: p.date, value: p.value })),
                  },
                ]}
                zeroLine
              />
            </div>
          </div>

          {freqComparison && (
            <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
              <h2 className="text-base font-semibold text-neutral-900">
                리밸런싱 주기별 성과 비교
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 text-xs text-neutral-400">
                      <th className="py-2 font-medium">주기</th>
                      <th className="py-2 text-right font-medium">CAGR</th>
                      <th className="py-2 text-right font-medium">MDD</th>
                      <th className="py-2 text-right font-medium">변동성</th>
                      <th className="py-2 text-right font-medium">샤프지수</th>
                    </tr>
                  </thead>
                  <tbody>
                    {freqComparison.map((row) => (
                      <tr
                        key={row.frequency}
                        className={`border-b border-neutral-100 ${
                          row.frequency === rebalanceFreq ? "bg-neutral-50" : ""
                        }`}
                      >
                        <td className="py-2.5 font-medium text-neutral-900">
                          {REBALANCE_LABELS[row.frequency]}
                        </td>
                        <td className="py-2.5 text-right text-neutral-600">{row.cagr}%</td>
                        <td className="py-2.5 text-right text-neutral-600">{row.mdd}%</td>
                        <td className="py-2.5 text-right text-neutral-600">{row.volatility}%</td>
                        <td className="py-2.5 text-right text-neutral-600">{row.sharpeRatio}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
