"use client";

import Link from "next/link";
import { useOnboardingProfile } from "@/lib/onboarding";
import { CLASS_COLORS, CLASS_LABELS } from "@/lib/recommendation";
import { usePortfolioSnapshot } from "@/hooks/use-portfolio-snapshot";
import { getRebalancingStatus, STATUS_STYLES } from "@/lib/rebalancing";

export default function DashboardPage() {
  const profile = useOnboardingProfile();
  const {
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
  } = usePortfolioSnapshot();

  if (!portfolio) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-10 text-center shadow-sm backdrop-blur">
        <h1 className="text-lg font-semibold text-neutral-900">
          아직 확정된 포트폴리오가 없어요
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          {profile
            ? "추천받은 배분을 확인하고 '이 배분으로 시작하기'로 확정해주세요."
            : "먼저 온보딩 설문을 완료하고 포트폴리오를 추천받아주세요."}
        </p>
        <Link
          href={profile ? "/recommend" : "/onboarding"}
          className="mt-6 inline-block rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          {profile ? "포트폴리오 추천 보기" : "온보딩 시작하기"}
        </Link>
      </div>
    );
  }

  const status = getRebalancingStatus(maxAbsDeviation);
  const confirmedDate = new Date(portfolio.confirmedAt);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-neutral-900">내 포트폴리오</h1>
          <p className="text-sm text-neutral-500">
            {confirmedDate.toLocaleDateString("ko-KR")}에 확정
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={isLoading}
          className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50"
        >
          {isLoading ? "갱신 중..." : "시세 새로고침"}
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-600">
          {error}
        </div>
      )}

      {allPricesLoaded && totalCurrentValue !== null && totalReturnPct !== null && (
        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs text-neutral-500">현재 평가금액</p>
              <p className="mt-1 text-3xl font-bold text-neutral-900">
                {Math.round(totalCurrentValue).toLocaleString("ko-KR")}원
              </p>
              <p
                className={`mt-1 text-sm font-medium ${
                  totalReturnPct >= 0 ? "text-rose-500" : "text-sky-600"
                }`}
              >
                {totalReturnPct >= 0 ? "+" : ""}
                {totalReturnPct.toFixed(2)}% (확정 시점 대비)
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${STATUS_STYLES[status].badge}`}
            >
              {STATUS_STYLES[status].label}
            </span>
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-neutral-200 pt-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-neutral-700">목표 배분 대비 이탈도</p>
              <Link
                href="/rebalancing"
                className="text-xs font-semibold text-neutral-500 underline underline-offset-2 hover:text-neutral-900"
              >
                리밸런싱 자세히 보기
              </Link>
            </div>
            {deviations.map((d) => (
              <div key={d.assetClass} className="flex items-center gap-3 text-sm">
                <span className="flex w-24 shrink-0 items-center gap-1.5 text-neutral-600">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: CLASS_COLORS[d.assetClass] }}
                  />
                  {CLASS_LABELS[d.assetClass]}
                </span>
                <span className="w-16 shrink-0 text-neutral-400">
                  목표 {d.targetWeight}%
                </span>
                <div className="relative h-1.5 flex-1 rounded-full bg-neutral-100">
                  <div
                    className={`absolute h-1.5 rounded-full ${STATUS_STYLES[getRebalancingStatus(Math.abs(d.gap))].bar}`}
                    style={{ width: `${Math.min(100, d.currentWeight)}%` }}
                  />
                </div>
                <span
                  className={`w-16 shrink-0 text-right font-semibold ${
                    Math.abs(d.gap) <= 5
                      ? "text-neutral-500"
                      : Math.abs(d.gap) <= 10
                        ? "text-amber-600"
                        : "text-rose-600"
                  }`}
                >
                  {d.gap >= 0 ? "+" : ""}
                  {d.gap.toFixed(1)}%p
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">보유 종목</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs text-neutral-400">
                <th className="py-2 font-medium">종목명</th>
                <th className="py-2 font-medium">자산군</th>
                <th className="py-2 text-right font-medium">수량</th>
                <th className="py-2 text-right font-medium">현재가</th>
                <th className="py-2 text-right font-medium">일간등락</th>
                <th className="py-2 text-right font-medium">평가금액</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.assetClass} className="border-b border-neutral-100">
                  <td className="py-2.5">
                    <p className="font-medium text-neutral-900">{r.etf.name}</p>
                    <p className="text-xs text-neutral-400">{r.etf.ticker}</p>
                  </td>
                  <td className="py-2.5 text-neutral-500">{CLASS_LABELS[r.assetClass]}</td>
                  <td className="py-2.5 text-right text-neutral-600">
                    {r.holding.quantity.toFixed(3)}
                  </td>
                  <td className="py-2.5 text-right text-neutral-600">
                    {r.price ? `${Math.round(r.price.priceKRW).toLocaleString("ko-KR")}원` : "—"}
                  </td>
                  <td
                    className={`py-2.5 text-right font-medium ${
                      r.price && r.price.changePct >= 0 ? "text-rose-500" : "text-sky-600"
                    }`}
                  >
                    {r.price
                      ? `${r.price.changePct >= 0 ? "+" : ""}${r.price.changePct}%`
                      : isLoading
                        ? "불러오는 중..."
                        : "—"}
                  </td>
                  <td className="py-2.5 text-right font-semibold text-neutral-900">
                    {r.currentValue
                      ? `${Math.round(r.currentValue).toLocaleString("ko-KR")}원`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/recommend"
          className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
        >
          포트폴리오 재설계
        </Link>
        <Link
          href="/rebalancing"
          className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
        >
          리밸런싱 자세히 보기
        </Link>
      </div>
    </div>
  );
}
