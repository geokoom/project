"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePortfolio } from "@/lib/portfolio";
import {
  ASSET_CLASSES,
  CLASS_LABELS,
  ETF_BY_CLASS,
  type AssetClass,
} from "@/lib/recommendation";
import {
  fetchBacktest,
  fetchMonteCarlo,
  fetchMoments,
  fetchRebalanceComparison,
  fetchStressTest,
  type BacktestResult,
  type BenchmarkKey,
  type FrequencyCompareRow,
  type MomentsResult,
  type MonteCarloDistribution,
  type MonteCarloResult,
  type RebalanceFrequency,
  type StressPreset,
  type StressTestResult,
} from "@/lib/market-api";
import { TimeSeriesChart } from "@/components/charts/time-series-chart";
import { CorrelationHeatmap } from "@/components/charts/correlation-heatmap";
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

const STRESS_PRESET_LABELS: Record<StressPreset, string> = {
  covid2020: "2020 코로나 쇼크",
  ratehike2022: "2022 금리인상기",
};

const TICKER_LABELS: Record<string, string> = Object.fromEntries(
  ASSET_CLASSES.map((ac) => [ETF_BY_CLASS[ac].ticker, CLASS_LABELS[ac]])
);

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
  const [tab, setTab] = useState<"backtest" | "scenario">("backtest");

  if (!portfolio) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-10 text-center shadow-sm backdrop-blur">
        <h1 className="text-lg font-semibold text-neutral-900">
          아직 확정된 포트폴리오가 없어요
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          백테스트와 시나리오 분석을 보려면 먼저 포트폴리오를 확정해주세요.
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
        <h1 className="text-lg font-semibold text-neutral-900">백테스트 & 시나리오 분석</h1>
        <p className="text-sm text-neutral-500">
          내 포트폴리오가 과거 시장에서 어떻게 움직였을지 검증하고, 위기 상황을
          시뮬레이션해요.
        </p>
      </div>

      <div className="flex gap-2">
        {(["backtest", "scenario"] as const).map((t) => (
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
            {t === "backtest" ? "백테스트" : "시나리오 분석"}
          </button>
        ))}
      </div>

      {tab === "backtest" ? (
        <BacktestTab portfolio={portfolio} />
      ) : (
        <ScenarioTab portfolio={portfolio} />
      )}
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

function ScenarioTab({ portfolio }: { portfolio: NonNullable<ReturnType<typeof usePortfolio>> }) {
  const { tickers, weights } = useMemo(() => tickersAndWeights(portfolio), [portfolio]);

  // --- 스트레스 테스트 ---
  const [preset, setPreset] = useState<StressPreset>("covid2020");
  const [stressResult, setStressResult] = useState<StressTestResult | null>(null);
  const [stressLoading, setStressLoading] = useState(false);
  const [stressError, setStressError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setStressLoading(true);
      setStressError("");
      try {
        const r = await fetchStressTest({ tickers, weights, preset });
        if (!cancelled) setStressResult(r);
      } catch (err) {
        if (!cancelled) {
          setStressError(err instanceof Error ? err.message : "스트레스 테스트에 실패했어요.");
        }
      } finally {
        if (!cancelled) setStressLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickers.join(","), preset]);

  // --- 몬테카를로 ---
  const [mcYears, setMcYears] = useState(10);
  const [mcDistribution, setMcDistribution] = useState<MonteCarloDistribution>("bootstrap");
  const [mcResult, setMcResult] = useState<MonteCarloResult | null>(null);
  const [mcLoading, setMcLoading] = useState(false);
  const [mcError, setMcError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setMcLoading(true);
      setMcError("");
      try {
        const r = await fetchMonteCarlo({
          tickers,
          weights,
          years: mcYears,
          simulations: 1500,
          distribution: mcDistribution,
          lookbackYears: 3,
        });
        if (!cancelled) setMcResult(r);
      } catch (err) {
        if (!cancelled) {
          setMcError(err instanceof Error ? err.message : "몬테카를로 시뮬레이션에 실패했어요.");
        }
      } finally {
        if (!cancelled) setMcLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickers.join(","), mcYears, mcDistribution]);

  // --- What-if ---
  const [moments, setMoments] = useState<MomentsResult | null>(null);
  const [whatIfWeights, setWhatIfWeights] = useState<Record<AssetClass, number>>(
    portfolio.weights
  );

  useEffect(() => {
    let cancelled = false;
    fetchMoments({ tickers, years: 3 })
      .then((r) => {
        if (!cancelled) setMoments(r);
      })
      .catch(() => {
        /* what-if는 부가 기능이라 실패해도 조용히 무시 */
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickers.join(",")]);

  const whatIfPerformance = useMemo(() => {
    if (!moments) return null;
    const total = ASSET_CLASSES.reduce((sum, ac) => sum + whatIfWeights[ac], 0);
    if (total <= 0) return null;
    let expectedReturn = 0;
    let variance = 0;
    const tickerWeights = ASSET_CLASSES.map((ac) => ({
      ticker: ETF_BY_CLASS[ac].ticker,
      w: whatIfWeights[ac] / total,
    }));
    for (const { ticker, w } of tickerWeights) {
      expectedReturn += w * (moments.expectedReturns[ticker] ?? 0);
    }
    for (const a of tickerWeights) {
      for (const b of tickerWeights) {
        const corr = moments.correlation[a.ticker]?.[b.ticker] ?? (a.ticker === b.ticker ? 1 : 0);
        const volA = moments.volatilities[a.ticker] ?? 0;
        const volB = moments.volatilities[b.ticker] ?? 0;
        variance += a.w * b.w * corr * volA * volB;
      }
    }
    return { expectedReturn, volatility: Math.sqrt(Math.max(0, variance)) };
  }, [moments, whatIfWeights]);

  return (
    <div className="flex flex-col gap-6">
      {/* 스트레스 테스트 */}
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">스트레스 테스트</h2>
        <p className="mt-1 text-sm text-neutral-500">
          2008년 금융위기는 이 서비스가 쓰는 데이터 소스가 2011년 이전 시세를 지원하지 않아
          제외했어요 — 백테스트 기간 편향 문제를 그대로 보여주는 사례라 숨기지 않았어요.
        </p>
        <div className="mt-4 flex gap-2">
          {(Object.keys(STRESS_PRESET_LABELS) as StressPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPreset(p)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                preset === p
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
              }`}
            >
              {STRESS_PRESET_LABELS[p]}
            </button>
          ))}
        </div>

        {stressError && <p className="mt-4 text-sm text-rose-600">{stressError}</p>}
        {stressLoading && !stressResult && (
          <p className="mt-4 text-sm text-neutral-400">계산 중이에요...</p>
        )}

        {stressResult && (
          <div className="mt-5 flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-neutral-200 p-4">
                <p className="text-xs text-neutral-500">
                  {stressResult.start} ~ {stressResult.end} 누적 손익
                </p>
                <p
                  className={`mt-1 text-xl font-bold ${
                    stressResult.cumulativeReturn >= 0 ? "text-rose-500" : "text-sky-600"
                  }`}
                >
                  {stressResult.cumulativeReturn}%
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 p-4">
                <p className="text-xs text-neutral-500">최대낙폭</p>
                <p className="mt-1 text-xl font-bold text-neutral-900">
                  {stressResult.maxDrawdown}%
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 p-4">
                <p className="text-xs text-neutral-500">최악의 하루</p>
                <p className="mt-1 text-xl font-bold text-neutral-900">{stressResult.worstDay}%</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-neutral-700">자산군별 구간 수익률</p>
              <div className="flex flex-wrap gap-3">
                {tickers.map((t) => (
                  <div
                    key={t}
                    className="rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  >
                    <span className="text-neutral-500">{TICKER_LABELS[t]}</span>{" "}
                    <span
                      className={`font-semibold ${
                        (stressResult.perAssetReturn[t] ?? 0) >= 0
                          ? "text-rose-500"
                          : "text-sky-600"
                      }`}
                    >
                      {stressResult.perAssetReturn[t]}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-neutral-700">
                위기 구간 자산군 간 상관관계
              </p>
              <p className="mb-3 text-xs text-neutral-400">
                평상시엔 낮았던 상관관계가 위기 상황에선 높아져(동반 하락) 분산투자 효과가
                약해질 수 있어요.
              </p>
              <CorrelationHeatmap
                tickers={tickers}
                labels={TICKER_LABELS}
                correlation={stressResult.correlation}
              />
            </div>
          </div>
        )}
      </div>

      {/* 몬테카를로 */}
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">몬테카를로 시뮬레이션</h2>
        <p className="mt-1 text-sm text-neutral-500">
          정규분포는 계산이 간단하지만 금융 수익률의 두꺼운 꼬리(fat-tail)를 과소평가할 수
          있어요. 히스토리컬 부트스트랩은 실제 과거 일별 수익률을 복원추출해 실제 분포와
          자산 간 상관관계를 그대로 반영해요.
        </p>
        <div className="mt-4 flex flex-wrap gap-6">
          <div>
            <p className="mb-2 text-xs font-medium text-neutral-500">투자 기간</p>
            <div className="flex gap-1.5">
              {[5, 10, 20].map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setMcYears(y)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    mcYears === y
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
                  onClick={() => setMcDistribution(opt.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    mcDistribution === opt.value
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

        {mcError && <p className="mt-4 text-sm text-rose-600">{mcError}</p>}
        {mcLoading && !mcResult && <p className="mt-4 text-sm text-neutral-400">시뮬레이션 중이에요...</p>}

        {mcResult && (
          <div className="mt-5 flex flex-col gap-4">
            <div className="flex items-center justify-between rounded-xl border border-neutral-200 p-4">
              <span className="text-sm text-neutral-600">{mcYears}년 후 원금 초과 확률</span>
              <span className="text-xl font-bold text-emerald-600">{mcResult.probPositive}%</span>
            </div>
            <div className="relative h-10 w-full rounded-full bg-neutral-100">
              {(["5", "25", "50", "75", "95"] as const).map((p) => {
                const value = mcResult.percentiles[p];
                const all = Object.values(mcResult.percentiles);
                const min = Math.min(...all, 0);
                const max = Math.max(...all);
                const left = ((value - min) / (max - min || 1)) * 100;
                return (
                  <div
                    key={p}
                    className="absolute top-0 flex h-10 -translate-x-1/2 flex-col items-center justify-center"
                    style={{ left: `${left}%` }}
                  >
                    <div
                      className={`h-3 w-3 rounded-full ${
                        p === "50" ? "bg-indigo-600" : "bg-neutral-400"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-5 gap-2 text-center text-xs text-neutral-500">
              <div>
                <p>하위 5%</p>
                <p className="font-semibold text-neutral-900">{mcResult.percentiles["5"]}%</p>
              </div>
              <div>
                <p>25%</p>
                <p className="font-semibold text-neutral-900">{mcResult.percentiles["25"]}%</p>
              </div>
              <div>
                <p>중앙값</p>
                <p className="font-semibold text-indigo-600">{mcResult.percentiles["50"]}%</p>
              </div>
              <div>
                <p>75%</p>
                <p className="font-semibold text-neutral-900">{mcResult.percentiles["75"]}%</p>
              </div>
              <div>
                <p>상위 95%</p>
                <p className="font-semibold text-neutral-900">{mcResult.percentiles["95"]}%</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* What-if */}
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">What-if 배분 조정</h2>
        <p className="mt-1 text-sm text-neutral-500">
          슬라이더로 자산군 비중을 바꿔보면서 기대수익률·변동성이 어떻게 바뀌는지 확인해보세요.
        </p>
        <div className="mt-5 flex flex-col gap-4">
          {ASSET_CLASSES.map((ac) => (
            <div key={ac} className="flex items-center gap-3">
              <span className="w-20 shrink-0 text-sm text-neutral-600">{CLASS_LABELS[ac]}</span>
              <input
                type="range"
                min={0}
                max={80}
                value={whatIfWeights[ac]}
                onChange={(e) =>
                  setWhatIfWeights((prev) => ({ ...prev, [ac]: Number(e.target.value) }))
                }
                className="flex-1 accent-neutral-900"
              />
              <span className="w-12 shrink-0 text-right text-sm font-semibold text-neutral-900">
                {whatIfWeights[ac]}%
              </span>
            </div>
          ))}
        </div>
        {whatIfPerformance && (
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-neutral-200 pt-5">
            <div>
              <p className="text-xs text-neutral-500">기대수익률 (연)</p>
              <p className="mt-1 text-xl font-bold text-neutral-900">
                {whatIfPerformance.expectedReturn.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">기대변동성</p>
              <p className="mt-1 text-xl font-bold text-neutral-900">
                {whatIfPerformance.volatility.toFixed(1)}%
              </p>
            </div>
          </div>
        )}
        <p className="mt-3 text-xs text-neutral-400">
          비중 합이 100%가 아니어도 자동으로 정규화해서 계산해요.
        </p>
      </div>
    </div>
  );
}
