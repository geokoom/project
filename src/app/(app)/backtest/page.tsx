"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePortfolio } from "@/hooks/use-portfolio";
import { useOnboardingProfile } from "@/hooks/use-onboarding-profile";
import { ASSET_CLASSES } from "@/lib/recommendation";
import {
  fetchBacktest,
  fetchMonteCarlo,
  fetchRebalanceComparison,
  type BacktestResult,
  type BenchmarkKey,
  type FrequencyCompareRow,
  type MonteCarloDistribution,
  type MonteCarloResult,
  type RebalanceFrequency,
} from "@/lib/market-api";
import { TimeSeriesChart } from "@/components/charts/time-series-chart";
import { MetricsTable } from "@/components/backtest/metrics-table";
import { MonteCarloFanChart } from "@/components/charts/monte-carlo-fan-chart";
import { HistogramKdeChart } from "@/components/charts/histogram-kde-chart";

function formatCompactKRW(v: number): string {
  if (Math.abs(v) >= 1_0000_0000) return `${(v / 1_0000_0000).toFixed(1)}억원`;
  if (Math.abs(v) >= 10_000) return `${(v / 10_000).toFixed(0)}만원`;
  return `${Math.round(v).toLocaleString("ko-KR")}원`;
}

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

type Portfolio = NonNullable<ReturnType<typeof usePortfolio>["portfolio"]>;

function tickersAndWeights(portfolio: Portfolio) {
  const tickers: string[] = [];
  const weights: Record<string, number> = {};
  for (const ac of ASSET_CLASSES) {
    const holdings = portfolio.holdings[ac];
    const classWeight = portfolio.weights[ac] / 100;
    for (const holding of holdings) {
      tickers.push(holding.ticker);
      weights[holding.ticker] = classWeight / holdings.length;
    }
  }
  return { tickers, weights };
}

export default function BacktestPage() {
  const { portfolio } = usePortfolio();
  const [tab, setTab] = useState<"backtest" | "montecarlo">("backtest");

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
          내 포트폴리오가 과거 시장에서 어떻게 움직였을지 검증하고, 미래 경로를 확률적으로
          시뮬레이션해요.
        </p>
      </div>

      <div className="flex gap-2">
        {(["backtest", "montecarlo"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
              tab === t
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
            }`}
          >
            {t === "backtest" ? "백테스트" : "몬테카를로 시뮬레이션"}
          </button>
        ))}
      </div>

      {tab === "backtest" ? (
        <BacktestTab portfolio={portfolio} />
      ) : (
        <MonteCarloTab portfolio={portfolio} />
      )}
    </div>
  );
}

function BacktestTab({ portfolio }: { portfolio: Portfolio }) {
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

const SIMULATION_YEAR_OPTIONS = [5, 10, 20, 30];
const SIMULATION_COUNT_OPTIONS = [500, 1000];

function MonteCarloTab({ portfolio }: { portfolio: Portfolio }) {
  const profile = useOnboardingProfile();
  const { tickers, weights } = useMemo(() => tickersAndWeights(portfolio), [portfolio]);

  const defaultYears = profile?.investmentHorizon ?? 10;
  const defaultGoal = Math.round(
    portfolio.initialAmount *
      Math.pow(1 + (profile?.targetReturn ?? 6) / 100, profile?.investmentHorizon ?? 10)
  );

  const [years, setYears] = useState(defaultYears);
  const [goalAmount, setGoalAmount] = useState(defaultGoal);
  const [simulations, setSimulations] = useState(1000);
  const [distribution, setDistribution] = useState<MonteCarloDistribution>("bootstrap");
  const [result, setResult] = useState<MonteCarloResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      setError("");
      try {
        const r = await fetchMonteCarlo({
          tickers,
          weights,
          initialAmount: portfolio.initialAmount,
          years,
          simulations,
          distribution,
          lookbackYears: 3,
          goalAmount: goalAmount > 0 ? goalAmount : undefined,
        });
        if (!cancelled) setResult(r);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "몬테카를로 시뮬레이션을 계산하지 못했어요. 백엔드 서버가 실행 중인지 확인해주세요."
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
  }, [tickers.join(","), years, simulations, distribution, goalAmount, portfolio.initialAmount]);

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <p className="mb-4 text-sm text-neutral-500">
          단순히 미래를 한 번 추정하는 게 아니라, 수백~수천 개의 무작위 시나리오를 생성해
          목표 달성 가능성과 리스크를 확률적으로 평가해요.
        </p>
        <div className="flex flex-wrap gap-6">
          <div>
            <label htmlFor="goalAmount" className="mb-2 block text-xs font-medium text-neutral-500">
              목표 자금
            </label>
            <input
              id="goalAmount"
              type="number"
              min={0}
              step={1000000}
              value={goalAmount}
              onChange={(e) => setGoalAmount(Number(e.target.value))}
              className="w-40 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 outline-none focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900"
            />
            <p className="mt-1 text-xs text-neutral-400">{formatCompactKRW(goalAmount)}</p>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-neutral-500">투자 기간</p>
            <div className="flex gap-1.5">
              {SIMULATION_YEAR_OPTIONS.map((y) => (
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
            <p className="mb-2 text-xs font-medium text-neutral-500">시나리오 개수</p>
            <div className="flex gap-1.5">
              {SIMULATION_COUNT_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSimulations(s)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    simulations === s
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                  }`}
                >
                  {s}개
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-neutral-500">분포 가정</p>
            <div className="flex gap-1.5">
              {(
                [
                  { value: "bootstrap", label: "히스토리컬 부트스트랩" },
                  { value: "normal", label: "정규분포" },
                ] as { value: MonteCarloDistribution; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDistribution(opt.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    distribution === opt.value
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-600">
          {error}
        </div>
      )}

      {isLoading && !result && (
        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-10 text-center text-sm text-neutral-400 shadow-sm backdrop-blur">
          {simulations.toLocaleString("ko-KR")}개 시나리오를 시뮬레이션하는 중이에요...
        </div>
      )}

      {result && (
        <>
          {result.goalAchievementRate !== null && (
            <div className="rounded-2xl border border-neutral-200 bg-white/80 p-6 shadow-sm backdrop-blur">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-neutral-500">
                    {years}년 후 목표 자금({formatCompactKRW(goalAmount)}) 달성 확률
                  </p>
                  <p className="mt-1 text-3xl font-bold text-indigo-600">
                    {result.goalAchievementRate}%
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <h2 className="text-base font-semibold text-neutral-900">확률적 자산 가치 추이</h2>
            <p className="mt-1 text-sm text-neutral-500">
              {simulations.toLocaleString("ko-KR")}개 시나리오 경로 중 일부를 표본으로
              보여드려요. 굵은 선은 중앙값과 상/하위 10% 경로예요.
            </p>
            <div className="mt-4">
              <MonteCarloFanChart
                timeYears={result.timeYears}
                samplePaths={result.samplePaths}
                medianPath={result.medianPath}
                p10Path={result.p10Path}
                p90Path={result.p90Path}
                goalAmount={result.goalAmount}
                valueFormat={formatCompactKRW}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <h2 className="text-base font-semibold text-neutral-900">말기 자산 분포</h2>
            <p className="mt-1 text-sm text-neutral-500">
              {years}년 후 최종 자산 가치가 어떻게 분포하는지 보여줘요. 빨간 점선은 목표
              자금이에요.
            </p>
            <div className="mt-4">
              <HistogramKdeChart
                binEdges={result.histogram.binEdges}
                counts={result.histogram.counts}
                kdeX={result.kde.x}
                kdeDensity={result.kde.density}
                goalAmount={result.goalAmount}
                valueFormat={formatCompactKRW}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-neutral-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <p className="text-xs text-neutral-500">VaR (95%)</p>
              <p className="mt-1 text-2xl font-bold text-neutral-900">
                {result.riskMetrics.var95}%
              </p>
              <p className="mt-1 text-xs text-neutral-400">
                95% 신뢰수준에서 {years}년 후 예상되는 최대 손실률
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <p className="text-xs text-neutral-500">CVaR (95%)</p>
              <p className="mt-1 text-2xl font-bold text-neutral-900">
                {result.riskMetrics.cvar95}%
              </p>
              <p className="mt-1 text-xs text-neutral-400">
                VaR를 넘어선 손실 발생 시 평균 손실률
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <p className="text-xs text-neutral-500">손실 확률</p>
              <p className="mt-1 text-2xl font-bold text-neutral-900">
                {result.riskMetrics.probLoss}%
              </p>
              <p className="mt-1 text-xs text-neutral-400">원금 대비 손실로 끝날 확률</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
