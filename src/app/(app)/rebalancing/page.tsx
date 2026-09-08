"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useOnboardingProfile, formatKRW } from "@/lib/onboarding";
import { CLASS_COLORS, CLASS_LABELS, ASSET_CLASSES } from "@/lib/recommendation";
import { usePortfolioSnapshot } from "@/hooks/use-portfolio-snapshot";
import { savePortfolio, type Holding } from "@/lib/portfolio";
import {
  STATUS_STYLES,
  TRADING_COST_RATE,
  addRebalancingHistoryEntry,
  getRebalancingStatus,
  getThresholdTradeoffTable,
  isBreached,
  saveRebalancingSettings,
  useRebalancingHistory,
  useRebalancingSettings,
  type ThresholdMethod,
  type ThresholdScope,
} from "@/lib/rebalancing";

export default function RebalancingPage() {
  const profile = useOnboardingProfile();
  const settings = useRebalancingSettings();
  const history = useRebalancingHistory();
  const {
    portfolio,
    rows,
    allPricesLoaded,
    totalCurrentValue,
    deviations,
    maxAbsDeviation,
    isLoading,
    error,
    refresh,
  } = usePortfolioSnapshot();

  const status = getRebalancingStatus(maxAbsDeviation);

  const tradeoffTable = useMemo(
    () => getThresholdTradeoffTable(totalCurrentValue ?? profile?.initialAmount ?? 10_000_000),
    [totalCurrentValue, profile?.initialAmount]
  );

  const simulatorRows = useMemo(() => {
    if (!portfolio || !allPricesLoaded || totalCurrentValue === null) return [];
    return rows.map((r) => {
      const targetValue = (portfolio.weights[r.assetClass] / 100) * totalCurrentValue;
      const diffValue = targetValue - (r.currentValue ?? 0);
      const diffQuantity = r.price ? diffValue / r.price.priceKRW : 0;
      const estimatedCost = Math.abs(diffValue) * TRADING_COST_RATE;
      return { ...r, targetValue, diffValue, diffQuantity, estimatedCost };
    });
  }, [portfolio, allPricesLoaded, totalCurrentValue, rows]);

  const totalEstimatedCost = simulatorRows.reduce((sum, r) => sum + r.estimatedCost, 0);

  function updateSettings(patch: Partial<typeof settings>) {
    saveRebalancingSettings({ ...settings, ...patch });
  }

  function handleExecute() {
    if (!portfolio || simulatorRows.length === 0) return;
    const holdings = {} as Record<(typeof ASSET_CLASSES)[number], Holding>;
    for (const r of simulatorRows) {
      if (!r.price) return;
      holdings[r.assetClass] = {
        ticker: r.holding.ticker,
        quantity: r.targetValue / r.price.priceKRW,
        purchasePrice: r.price.priceKRW,
      };
    }
    savePortfolio({
      ...portfolio,
      holdings,
      lastRebalancedAt: new Date().toISOString(),
    });
    addRebalancingHistoryEntry({
      executedAt: new Date().toISOString(),
      reason: "수동 실행",
      maxDeviationPct: maxAbsDeviation,
      executed: true,
    });
    refresh();
  }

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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-neutral-900">리밸런싱</h1>
          <p className="text-sm text-neutral-500">
            목표 배분 대비 이탈을 모니터링하고 실행안을 제시해요.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {allPricesLoaded && (
            <span
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${STATUS_STYLES[status].badge}`}
            >
              {STATUS_STYLES[status].label} · 최대 이탈 {maxAbsDeviation.toFixed(1)}%p
            </span>
          )}
          <button
            type="button"
            onClick={refresh}
            disabled={isLoading}
            className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50"
          >
            {isLoading ? "갱신 중..." : "시세 새로고침"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-600">
          {error}
        </div>
      )}

      {/* 종목별 이탈도 바 차트 */}
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">종목별 이탈도</h2>
        <p className="mt-1 text-sm text-neutral-500">
          회색 음영은 현재 임계값({settings.method === "absolute" ? `±${settings.threshold}%p` : `목표 대비 ±${settings.threshold}%`})
          내 허용 범위예요. 막대가 음영을 벗어나면 이탈로 판단해요.
        </p>
        <div className="mt-6 flex flex-col gap-5">
          {deviations.map((d) => {
            const breached = isBreached(d.gap, d.targetWeight, settings);
            const bandHalfWidth =
              settings.method === "absolute"
                ? settings.threshold
                : (settings.threshold / 100) * d.targetWeight;
            const bandStart = Math.max(0, d.targetWeight - bandHalfWidth);
            const bandEnd = Math.min(100, d.targetWeight + bandHalfWidth);
            return (
              <div key={d.assetClass}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 font-medium text-neutral-700">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: CLASS_COLORS[d.assetClass] }}
                    />
                    {CLASS_LABELS[d.assetClass]}
                    {breached && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-600">
                        이탈
                      </span>
                    )}
                  </span>
                  <span className="text-neutral-500">
                    목표 {d.targetWeight}% · 현재 {d.currentWeight.toFixed(1)}% (
                    {d.gap >= 0 ? "+" : ""}
                    {d.gap.toFixed(1)}%p)
                  </span>
                </div>
                <div className="relative h-3 w-full rounded-full bg-neutral-100">
                  <div
                    className="absolute h-3 rounded-full bg-neutral-200"
                    style={{ left: `${bandStart}%`, width: `${bandEnd - bandStart}%` }}
                  />
                  <div
                    className="absolute top-1/2 h-2 w-0.5 -translate-y-1/2 bg-neutral-400"
                    style={{ left: `${d.targetWeight}%` }}
                  />
                  <div
                    className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${
                      breached ? "bg-rose-500" : "bg-emerald-500"
                    }`}
                    style={{ left: `${Math.min(100, Math.max(0, d.currentWeight))}%` }}
                  />
                </div>
              </div>
            );
          })}
          {!allPricesLoaded && (
            <p className="text-sm text-neutral-400">시세를 불러오는 중이에요...</p>
          )}
        </div>
      </div>

      {/* 임계값 및 알림 설정 */}
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">이탈 임계값 설정</h2>
        <div className="mt-5 flex flex-col gap-5">
          <div>
            <p className="mb-2 text-sm font-medium text-neutral-700">기준 방식</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { value: "absolute", label: "절대 이탈률 (%p)" },
                  { value: "relative", label: "상대 이탈률 (목표 대비 %)" },
                ] as { value: ThresholdMethod; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateSettings({ method: opt.value })}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                    settings.method === opt.value
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end gap-3">
            <div>
              <label htmlFor="threshold" className="mb-1.5 block text-sm font-medium text-neutral-700">
                임계값
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="threshold"
                  type="number"
                  min={1}
                  max={50}
                  value={settings.threshold}
                  onChange={(e) => updateSettings({ threshold: Number(e.target.value) })}
                  className="w-24 rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900"
                />
                <span className="text-sm text-neutral-500">
                  {settings.method === "absolute" ? "%p" : "% (목표 대비)"}
                </span>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-neutral-700">적용 기준</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { value: "perClass", label: "종목별 기준" },
                  { value: "portfolio", label: "포트폴리오 전체 기준" },
                ] as { value: ThresholdScope; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateSettings({ scope: opt.value })}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                    settings.scope === opt.value
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-neutral-400">
              {settings.scope === "perClass"
                ? "자산군 하나라도 임계값을 넘으면 이탈로 표시해요."
                : "전체 자산군 중 가장 큰 이탈(현재 " +
                  maxAbsDeviation.toFixed(1) +
                  "%p)만 기준으로 판단해요."}
            </p>
          </div>

          <div className="border-t border-neutral-200 pt-5">
            <p className="mb-2 text-sm font-medium text-neutral-700">알림 설정</p>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                {(
                  [
                    { value: "daily", label: "일간" },
                    { value: "weekly", label: "주간" },
                  ] as { value: "daily" | "weekly"; label: string }[]
                ).map((opt) => (
                  <label key={opt.value} className="flex items-center gap-1.5 text-sm text-neutral-600">
                    <input
                      type="radio"
                      name="alertFrequency"
                      checked={settings.alertFrequency === opt.value}
                      onChange={() => updateSettings({ alertFrequency: opt.value })}
                      className="h-4 w-4 text-neutral-900 focus:ring-neutral-900"
                    />
                    {opt.label} 점검
                  </label>
                ))}
              </div>
              <span className="text-neutral-300">|</span>
              <label className="flex items-center gap-1.5 text-sm text-neutral-600">
                <input
                  type="checkbox"
                  checked={settings.alertEmail}
                  onChange={(e) => updateSettings({ alertEmail: e.target.checked })}
                  className="h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                />
                이메일
              </label>
              <label className="flex items-center gap-1.5 text-sm text-neutral-600">
                <input
                  type="checkbox"
                  checked={settings.alertPush}
                  onChange={(e) => updateSettings({ alertPush: e.target.checked })}
                  className="h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                />
                푸시
              </label>
            </div>
            <p className="mt-2 text-xs text-neutral-400">
              알림 발송은 아직 준비 중이에요. 설정만 저장돼요.
            </p>
          </div>
        </div>
      </div>

      {/* 임계값 설계 근거 */}
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">임계값을 어떻게 정할까요?</h2>
        <p className="mt-1 text-sm text-neutral-500">
          임계값을 좁히면 리밸런싱이 잦아져 거래비용이 늘고, 넓히면 목표 위험 수준 대비 이탈이
          커져요. 아래 표는 대표적인 가정(연간 리밸런싱 시 포트폴리오의 약 15%가 매매, 거래비용률{" "}
          {(TRADING_COST_RATE * 100).toFixed(2)}%)으로 이 관계를 추정한 예시예요. 실제 과거
          데이터 백테스트 기반 최적화는 아직 준비 중이에요.
        </p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs text-neutral-400">
                <th className="py-2 font-medium">임계값</th>
                <th className="py-2 text-right font-medium">예상 연간 리밸런싱</th>
                <th className="py-2 text-right font-medium">예상 연간 거래비용</th>
                <th className="py-2 text-right font-medium">평균 허용 이탈도</th>
              </tr>
            </thead>
            <tbody>
              {tradeoffTable.map((row) => (
                <tr
                  key={row.threshold}
                  className={`border-b border-neutral-100 ${
                    settings.method === "absolute" && row.threshold === settings.threshold
                      ? "bg-neutral-50"
                      : ""
                  }`}
                >
                  <td className="py-2.5 font-medium text-neutral-900">±{row.threshold}%p</td>
                  <td className="py-2.5 text-right text-neutral-600">
                    {row.estimatedAnnualRebalances}회
                  </td>
                  <td className="py-2.5 text-right text-neutral-600">
                    {formatKRW(Math.round(row.estimatedAnnualCost))}원
                  </td>
                  <td className="py-2.5 text-right text-neutral-600">
                    ±{row.avgAllowedDeviation}%p
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 리밸런싱 시뮬레이터 */}
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">
          지금 리밸런싱한다면
        </h2>
        <p className="mt-1 text-sm text-neutral-500">
          목표 비중대로 맞추기 위해 필요한 매수/매도 금액과 예상 거래비용이에요.
        </p>
        {simulatorRows.length > 0 ? (
          <>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-xs text-neutral-400">
                    <th className="py-2 font-medium">종목명</th>
                    <th className="py-2 text-right font-medium">매수/매도 금액</th>
                    <th className="py-2 text-right font-medium">수량</th>
                    <th className="py-2 text-right font-medium">예상 거래비용</th>
                  </tr>
                </thead>
                <tbody>
                  {simulatorRows.map((r) => (
                    <tr key={r.assetClass} className="border-b border-neutral-100">
                      <td className="py-2.5">
                        <p className="font-medium text-neutral-900">{r.etf.name}</p>
                        <p className="text-xs text-neutral-400">{CLASS_LABELS[r.assetClass]}</p>
                      </td>
                      <td
                        className={`py-2.5 text-right font-semibold ${
                          r.diffValue >= 0 ? "text-rose-500" : "text-sky-600"
                        }`}
                      >
                        {r.diffValue >= 0 ? "매수 " : "매도 "}
                        {formatKRW(Math.round(Math.abs(r.diffValue)))}원
                      </td>
                      <td className="py-2.5 text-right text-neutral-600">
                        {r.diffQuantity >= 0 ? "+" : ""}
                        {r.diffQuantity.toFixed(3)}
                      </td>
                      <td className="py-2.5 text-right text-neutral-500">
                        {formatKRW(Math.round(r.estimatedCost))}원
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-5">
              <p className="text-sm text-neutral-600">
                총 예상 거래비용{" "}
                <span className="font-semibold text-neutral-900">
                  {formatKRW(Math.round(totalEstimatedCost))}원
                </span>
              </p>
              <button
                type="button"
                onClick={handleExecute}
                className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
              >
                지금 리밸런싱 실행
              </button>
            </div>
          </>
        ) : (
          <p className="mt-4 text-sm text-neutral-400">시세를 불러오는 중이에요...</p>
        )}
      </div>

      {/* 리밸런싱 히스토리 */}
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">리밸런싱 히스토리</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-400">
            아직 실행한 리밸런싱이 없어요.
          </p>
        ) : (
          <ol className="mt-5 flex flex-col gap-4 border-l border-neutral-200 pl-5">
            {history.map((entry) => (
              <li key={entry.id} className="relative">
                <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full bg-neutral-900" />
                <p className="text-sm font-medium text-neutral-900">
                  {new Date(entry.executedAt).toLocaleString("ko-KR")}
                </p>
                <p className="text-sm text-neutral-500">
                  {entry.reason} · 당시 최대 이탈 {entry.maxDeviationPct.toFixed(1)}%p ·{" "}
                  <span className={entry.executed ? "text-emerald-600" : "text-neutral-400"}>
                    {entry.executed ? "실행됨" : "실행 안 함"}
                  </span>
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
