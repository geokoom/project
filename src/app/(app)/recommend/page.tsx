"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getRiskAversionCoefficient, getRiskGrade } from "@/lib/onboarding";
import { useOnboardingProfile } from "@/hooks/use-onboarding-profile";
import {
  ASSET_CLASSES,
  ETF_CANDIDATES_BY_CLASS,
  METHOD_DESCRIPTIONS,
  METHOD_LABELS,
  getAchievability,
  type AchievabilityLevel,
  type AssetClass,
  type OptimizationMethod,
} from "@/lib/recommendation";
import {
  fetchEfficientFrontier,
  fetchOptimize,
  fetchPrices,
  type FrontierPoint,
  type OptimizeResult,
} from "@/lib/market-api";
import type { Holding } from "@/lib/portfolio";
import { savePortfolio } from "@/app/actions/portfolio";
import { AllocationDonut } from "@/components/recommend/allocation-donut";
import { AllocationByClass } from "@/components/recommend/allocation-by-class";
import { EfficientFrontierChart } from "@/components/recommend/efficient-frontier-chart";

const METHODS: OptimizationMethod[] = ["meanVariance", "minVariance", "riskParity"];
const LOOKBACK_OPTIONS = [1, 3, 5];

const ACHIEVABILITY_STYLES: Record<AchievabilityLevel, string> = {
  high: "bg-emerald-100 text-emerald-700",
  moderate: "bg-amber-100 text-amber-700",
  low: "bg-sky-100 text-sky-700",
};

function classTickers(): Record<AssetClass, string[]> {
  return Object.fromEntries(
    ASSET_CLASSES.map((assetClass) => [
      assetClass,
      ETF_CANDIDATES_BY_CLASS[assetClass].map((etf) => etf.ticker),
    ])
  ) as Record<AssetClass, string[]>;
}

export default function RecommendPage() {
  const router = useRouter();
  const profile = useOnboardingProfile();
  const [method, setMethod] = useState<OptimizationMethod>("meanVariance");
  const [lookbackYears, setLookbackYears] = useState(3);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState("");

  const [results, setResults] = useState<Record<OptimizationMethod, OptimizeResult> | null>(null);
  const [frontierPoints, setFrontierPoints] = useState<FrontierPoint[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  const selected = results?.[method] ?? null;
  const weights = selected?.weights ?? null;
  const expectedReturn = selected?.expectedReturn ?? null;
  const expectedVolatility = selected?.expectedVolatility ?? null;
  const sharpeRatio = selected?.sharpeRatio ?? null;
  const asOf = selected?.asOf ?? "";

  const grade = useMemo(() => (profile ? getRiskGrade(profile.riskScore) : null), [profile]);
  const riskAversion = useMemo(
    () => (profile ? getRiskAversionCoefficient(profile.riskScore) : null),
    [profile]
  );
  const achievability = useMemo(
    () =>
      expectedReturn !== null && profile
        ? getAchievability(expectedReturn, profile.targetReturn)
        : null,
    [expectedReturn, profile]
  );

  useEffect(() => {
    if (!profile || riskAversion === null) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setLoadError("");
      try {
        const tickers = classTickers();
        const [meanVariance, minVariance, riskParity, frontierResult] = await Promise.all([
          fetchOptimize({ classTickers: tickers, method: "meanVariance", riskAversion: riskAversion!, years: lookbackYears }),
          fetchOptimize({ classTickers: tickers, method: "minVariance", riskAversion: riskAversion!, years: lookbackYears }),
          fetchOptimize({ classTickers: tickers, method: "riskParity", riskAversion: riskAversion!, years: lookbackYears }),
          fetchEfficientFrontier({ classTickers: tickers, years: lookbackYears }),
        ]);
        if (cancelled) return;
        setResults({ meanVariance, minVariance, riskParity });
        setFrontierPoints(frontierResult.points);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "최적화를 계산하지 못했어요. 백엔드 서버(FastAPI, localhost:8000)가 실행 중인지 확인해주세요."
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
  }, [profile, riskAversion, lookbackYears]);

  async function handleConfirm() {
    if (!weights || !profile) return;
    setIsConfirming(true);
    setConfirmError("");
    try {
      const allTickers = ASSET_CLASSES.flatMap((assetClass) =>
        ETF_CANDIDATES_BY_CLASS[assetClass].map((etf) => etf.ticker)
      );
      const prices = await fetchPrices(allTickers);
      const priceByTicker = new Map(prices.map((p) => [p.ticker, p]));

      const holdings = {} as Record<AssetClass, Holding[]>;
      for (const assetClass of ASSET_CLASSES) {
        const candidates = ETF_CANDIDATES_BY_CLASS[assetClass];
        const classTargetValue = (weights[assetClass] / 100) * profile.initialAmount;
        const perTickerValue = classTargetValue / candidates.length;
        holdings[assetClass] = candidates.map((etf) => {
          const price = priceByTicker.get(etf.ticker);
          if (!price) throw new Error(`${etf.ticker} 시세를 찾을 수 없습니다.`);
          return {
            ticker: etf.ticker,
            quantity: perTickerValue / price.priceKRW,
            purchasePrice: price.priceKRW,
          };
        });
      }

      await savePortfolio({
        method,
        weights,
        initialAmount: profile.initialAmount,
        confirmedAt: new Date().toISOString(),
        holdings,
      });
      router.push("/dashboard");
    } catch (error) {
      setConfirmError(
        error instanceof Error
          ? error.message
          : "포트폴리오를 확정하지 못했습니다. 잠시 후 다시 시도해주세요."
      );
    } finally {
      setIsConfirming(false);
    }
  }

  if (!profile || !grade || riskAversion === null) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-10 text-center shadow-sm backdrop-blur">
        <h1 className="text-lg font-semibold text-neutral-900">
          아직 투자자 프로파일이 없어요
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          포트폴리오를 추천받으려면 온보딩 설문을 먼저 완료해주세요.
        </p>
        <Link
          href="/onboarding"
          className="mt-6 inline-block rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          온보딩 시작하기
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold text-neutral-900">추천 포트폴리오</h1>
          <p className="text-sm text-neutral-500">
            투자자 프로파일(
            <span className="font-medium text-neutral-700">{grade.label}</span>, λ=
            {riskAversion}, 목표 수익률 {profile.targetReturn}%)을 바탕으로 최근 {lookbackYears}
            년 실제 시세로 계산한 배분이에요.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {METHODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                  method === m
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                }`}
              >
                {METHOD_LABELS[m]}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <span>추정 기간</span>
            {LOOKBACK_OPTIONS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setLookbackYears(y)}
                className={`rounded-full border px-3 py-1 font-semibold transition-colors ${
                  lookbackYears === y
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                }`}
              >
                {y}년
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 text-sm text-neutral-600">{METHOD_DESCRIPTIONS[method]}</p>

        {results && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[420px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-xs text-neutral-400">
                  <th className="pb-1.5 text-left font-medium">방식</th>
                  <th className="pb-1.5 text-right font-medium">기대수익률</th>
                  <th className="pb-1.5 text-right font-medium">기대변동성</th>
                  <th
                    className="pb-1.5 text-right font-medium"
                    title="위험(변동성) 1단위당 무위험 이자를 뺀 초과수익 — 높을수록 효율적이에요."
                  >
                    샤프지수
                  </th>
                </tr>
              </thead>
              <tbody>
                {METHODS.map((m) => {
                  const r = results[m];
                  const isSelected = m === method;
                  return (
                    <tr
                      key={m}
                      onClick={() => setMethod(m)}
                      className={`cursor-pointer ${isSelected ? "bg-neutral-900" : "hover:bg-neutral-50"}`}
                    >
                      <td
                        className={`rounded-l-lg px-2.5 py-2 font-semibold ${isSelected ? "text-white" : "text-neutral-700"}`}
                      >
                        {METHOD_LABELS[m]}
                      </td>
                      <td
                        className={`px-2.5 py-2 text-right ${isSelected ? "text-white" : "text-neutral-600"}`}
                      >
                        {r.expectedReturn}%
                      </td>
                      <td
                        className={`px-2.5 py-2 text-right ${isSelected ? "text-white" : "text-neutral-600"}`}
                      >
                        {r.expectedVolatility}%
                      </td>
                      <td
                        className={`rounded-r-lg px-2.5 py-2 text-right ${isSelected ? "text-white" : "text-neutral-600"}`}
                      >
                        {r.sharpeRatio}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-3 text-xs text-neutral-400">
          추정 기간(lookback window)을 바꾸면 최근 시장 국면이 달라져 기대수익률·공분산
          추정치와 배분이 함께 달라져요. 공분산은 추정오차를 줄이기 위해 Ledoit-Wolf
          축소(shrinkage) 기법을 적용했어요.
        </p>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-600">
          {loadError}
        </div>
      )}

      {isLoading && !weights && (
        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-10 text-center text-sm text-neutral-400 shadow-sm backdrop-blur">
          실제 과거 시세로 최적화를 계산하는 중이에요...
        </div>
      )}

      {weights && expectedReturn !== null && expectedVolatility !== null && sharpeRatio !== null && (
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-neutral-900">추천 자산 배분</h2>
              {isLoading && <span className="text-xs text-neutral-400">재계산 중...</span>}
            </div>
            <div className="mt-5">
              <AllocationDonut weights={weights} />
            </div>
            <p className="mt-5 text-xs text-neutral-400">
              자산군 비중은 위험 선호도로 계산하고, 그 안에서는 성격이 다른 대표 종목 5개에
              균등분산해서 담아요 — 종목 하나에 쏠리는 리스크를 줄이기 위해서예요.
            </p>

            <p className="mt-6 text-sm text-neutral-500">
              자산군을 눌러서 그 안에 담길 개별 종목을 확인할 수 있어요.
            </p>
            <AllocationByClass weights={weights} />
            {asOf && (
              <p className="mt-3 text-xs text-neutral-400">최근 시세 기준일: {asOf}</p>
            )}
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <h2 className="text-base font-semibold text-neutral-900">효율적 투자선</h2>
            <p className="mt-1 text-sm text-neutral-500">
              최근 {lookbackYears}년 실제 수익률·공분산으로 계산한 효율적 투자선이에요. 각
              점은 목표수익률을 바꿔가며 그 수준에서 위험(변동성)을 최소화한 배분이고, 위쪽
              곡선에 가까울수록 같은 위험 대비 더 높은 기대수익률을 의미해요.
            </p>
            <div className="mt-4">
              <EfficientFrontierChart
                frontierPoints={frontierPoints}
                portfolioVolatility={expectedVolatility}
                portfolioReturn={expectedReturn}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-neutral-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <p className="text-xs text-neutral-500">기대수익률 (연)</p>
              <p className="mt-1 text-2xl font-bold text-neutral-900">{expectedReturn}%</p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <p className="text-xs text-neutral-500">기대변동성 (표준편차)</p>
              <p className="mt-1 text-2xl font-bold text-neutral-900">{expectedVolatility}%</p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <p className="text-xs text-neutral-500">샤프지수</p>
              <p className="mt-1 text-2xl font-bold text-neutral-900">{sharpeRatio}</p>
              <p className="mt-1 text-xs text-neutral-400">
                감수한 위험(변동성) 1단위당 무위험 이자(연 3% 가정)를 뺀 초과수익이 얼마인지예요.
                같은 위험이라면 이 값이 높을수록 더 효율적인 배분이라는 뜻이에요.
              </p>
            </div>
          </div>

          {achievability && (
            <div className="rounded-2xl border border-neutral-200 bg-white/80 p-6 shadow-sm backdrop-blur">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${ACHIEVABILITY_STYLES[achievability.level]}`}
                >
                  {achievability.label}
                </span>
                <span className="text-sm text-neutral-500">
                  목표 수익률 {profile.targetReturn}% 대비 기대수익률 {expectedReturn}%
                </span>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-6 text-center shadow-sm backdrop-blur">
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isConfirming}
              className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-400 sm:w-auto sm:px-10"
            >
              {isConfirming ? "실시간 시세 확인 중..." : "이 배분으로 시작하기"}
            </button>
            {confirmError && <p className="mt-3 text-xs text-rose-500">{confirmError}</p>}
            <p className="mt-3 text-xs text-neutral-400">
              이 화면은 정보 제공을 위한 참고용이며, 특정 종목에 대한 투자 권유가 아니에요.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
