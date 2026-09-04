"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { getRiskGrade, useOnboardingProfile } from "@/lib/onboarding";
import {
  ASSET_CLASSES,
  CLASS_COLORS,
  CLASS_LABELS,
  ETF_BY_CLASS,
  METHOD_LABELS,
  getAchievability,
  getAllocation,
  getExpectedPerformance,
  type AchievabilityLevel,
  type OptimizationMethod,
} from "@/lib/recommendation";
import { AllocationDonut } from "@/components/recommend/allocation-donut";
import { EfficientFrontierChart } from "@/components/recommend/efficient-frontier-chart";

const METHODS: OptimizationMethod[] = ["meanVariance", "minVariance", "riskParity"];

const ACHIEVABILITY_STYLES: Record<AchievabilityLevel, string> = {
  high: "bg-emerald-100 text-emerald-700",
  moderate: "bg-amber-100 text-amber-700",
  low: "bg-sky-100 text-sky-700",
};

function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden px-4 py-16">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: "radial-gradient(circle, #d4d4d4 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            maskImage:
              "radial-gradient(ellipse 60% 50% at 50% 20%, black 40%, transparent 100%)",
          }}
        />
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-400/30 blur-3xl" />
        <div className="absolute -right-24 top-10 h-80 w-80 rounded-full bg-emerald-300/30 blur-3xl" />
      </div>
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="bg-gradient-to-r from-indigo-600 to-emerald-600 bg-clip-text text-xl font-extrabold tracking-tight text-transparent"
          >
            QUANTFOLIO
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function RecommendPage() {
  const profile = useOnboardingProfile();
  const [method, setMethod] = useState<OptimizationMethod>("meanVariance");

  const grade = useMemo(() => (profile ? getRiskGrade(profile.riskScore) : null), [profile]);
  const weights = useMemo(
    () => (grade ? getAllocation(grade.grade, method) : null),
    [grade, method]
  );
  const performance = useMemo(
    () => (weights ? getExpectedPerformance(weights) : null),
    [weights]
  );
  const achievability = useMemo(
    () =>
      performance && profile ? getAchievability(performance.expectedReturn, profile.targetReturn) : null,
    [performance, profile]
  );

  if (!profile || !grade || !weights || !performance || !achievability) {
    return (
      <PageShell>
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
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="flex flex-col gap-6">
        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
          <div className="flex flex-col gap-1">
            <h1 className="text-lg font-semibold text-neutral-900">추천 포트폴리오</h1>
            <p className="text-sm text-neutral-500">
              투자자 프로파일(
              <span className="font-medium text-neutral-700">{grade.label}</span>, 목표
              수익률 {profile.targetReturn}%)을 바탕으로 계산된 자산 배분이에요.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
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
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
          <h2 className="text-base font-semibold text-neutral-900">추천 자산 배분</h2>
          <div className="mt-5">
            <AllocationDonut weights={weights} />
          </div>

          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-xs text-neutral-400">
                  <th className="py-2 font-medium">티커</th>
                  <th className="py-2 font-medium">종목명</th>
                  <th className="py-2 font-medium">자산군</th>
                  <th className="py-2 text-right font-medium">비중</th>
                  <th className="py-2 text-right font-medium">운용보수</th>
                </tr>
              </thead>
              <tbody>
                {ASSET_CLASSES.map((assetClass) => {
                  const etf = ETF_BY_CLASS[assetClass];
                  return (
                    <tr key={assetClass} className="border-b border-neutral-100">
                      <td className="py-2.5 text-neutral-500">{etf.ticker}</td>
                      <td className="py-2.5 font-medium text-neutral-900">{etf.name}</td>
                      <td className="py-2.5 text-neutral-500">
                        <span className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: CLASS_COLORS[assetClass] }}
                          />
                          {CLASS_LABELS[assetClass]}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-semibold text-neutral-900">
                        {weights[assetClass]}%
                      </td>
                      <td className="py-2.5 text-right text-neutral-500">
                        {etf.expenseRatio.toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
          <h2 className="text-base font-semibold text-neutral-900">효율적 투자선</h2>
          <p className="mt-1 text-sm text-neutral-500">
            가능한 포트폴리오 조합들과 비교했을 때 추천 포트폴리오의 위치예요. 위쪽 곡선에
            가까울수록 같은 위험 대비 더 높은 기대수익률을 의미해요.
          </p>
          <div className="mt-4">
            <EfficientFrontierChart
              portfolioVolatility={performance.expectedVolatility}
              portfolioReturn={performance.expectedReturn}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-5 shadow-sm backdrop-blur">
            <p className="text-xs text-neutral-500">기대수익률 (연)</p>
            <p className="mt-1 text-2xl font-bold text-neutral-900">
              {performance.expectedReturn}%
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-5 shadow-sm backdrop-blur">
            <p className="text-xs text-neutral-500">기대변동성 (표준편차)</p>
            <p className="mt-1 text-2xl font-bold text-neutral-900">
              {performance.expectedVolatility}%
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-5 shadow-sm backdrop-blur">
            <p className="text-xs text-neutral-500">샤프지수</p>
            <p className="mt-1 text-2xl font-bold text-neutral-900">
              {performance.sharpeRatio}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-6 shadow-sm backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${ACHIEVABILITY_STYLES[achievability.level]}`}
              >
                {achievability.label}
              </span>
              <span className="text-sm text-neutral-500">
                목표 수익률 {profile.targetReturn}% 대비 기대수익률 {performance.expectedReturn}%
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-6 text-center shadow-sm backdrop-blur">
          <button
            type="button"
            disabled
            title="홈 대시보드는 준비 중이에요"
            className="w-full cursor-not-allowed rounded-lg bg-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-500 sm:w-auto sm:px-10"
          >
            이 배분으로 시작하기 (준비 중)
          </button>
          <p className="mt-3 text-xs text-neutral-400">
            이 화면은 정보 제공을 위한 참고용이며, 특정 종목에 대한 투자 권유가 아니에요.
          </p>
        </div>
      </div>
    </PageShell>
  );
}
