"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePortfolio } from "@/hooks/use-portfolio";
import { usePortfolioReport } from "@/hooks/use-portfolio-report";
import { ASSET_CLASSES, ASSET_CLASS_BY_TICKER, FACTOR_PROFILE_BY_TICKER } from "@/lib/recommendation";
import type { ReturnContributionPeriodKey } from "@/lib/market-api";
import { CorrelationHeatmap } from "@/components/reports/correlation-heatmap";
import { RiskContributionList } from "@/components/reports/risk-contribution-list";
import { FactorExposureBars, type FactorGroup } from "@/components/reports/factor-exposure-bars";
import { ReturnContributionBars } from "@/components/reports/return-contribution-bars";
import { ReportExportButtons } from "@/components/reports/export-buttons";
import { CollapsibleClassGroup } from "@/components/ui/collapsible-class-group";

const PERIOD_LABELS: Record<ReturnContributionPeriodKey, string> = {
  "1m": "1개월",
  "3m": "3개월",
  "6m": "6개월",
  "1y": "1년",
};

function groupByFactor(
  tickers: string[],
  weights: Record<string, number>,
  pick: (ticker: string) => string
): FactorGroup[] {
  const totals = new Map<string, number>();
  for (const ticker of tickers) {
    const key = pick(ticker);
    totals.set(key, (totals.get(key) ?? 0) + (weights[ticker] ?? 0) * 100);
  }
  return Array.from(totals.entries()).map(([label, pct]) => ({ label, pct }));
}

/** 스타일/섹터는 주식(대형주·성장·가치...)과 채권(장기국채·회사채...), 원자재(금·은...)
 * 라벨이 한 축에 섞여 있어서 포트폴리오 전체 기준으로 묶으면 서로 비교 대상이 아닌
 * 값들이 한 리스트에 나열돼 알아보기 어렵다. 자산군 안에서만, 그 자산군 비중을 100%로
 * 다시 정규화해서 보여주면 "이 자산군 안에서 어떻게 나뉘어 있는지"가 바로 보인다. */
function groupByFactorWithinClass(
  tickers: string[],
  weights: Record<string, number>,
  pick: (ticker: string) => string
): FactorGroup[] {
  const classTotal = tickers.reduce((sum, t) => sum + (weights[t] ?? 0), 0);
  if (classTotal <= 0) return [];
  const totals = new Map<string, number>();
  for (const ticker of tickers) {
    const key = pick(ticker);
    totals.set(key, (totals.get(key) ?? 0) + ((weights[ticker] ?? 0) / classTotal) * 100);
  }
  return Array.from(totals.entries()).map(([label, pct]) => ({ label, pct }));
}

export default function ReportsPage() {
  const { portfolio } = usePortfolio();
  const report = usePortfolioReport(portfolio);
  const [period, setPeriod] = useState<ReturnContributionPeriodKey>("3m");

  const regionGroups = useMemo(
    () => groupByFactor(report.tickers, report.weights, (t) => FACTOR_PROFILE_BY_TICKER[t]?.region ?? "기타"),
    [report.tickers, report.weights]
  );
  const styleGroupsByClass = useMemo(() => {
    return ASSET_CLASSES.filter((assetClass) =>
      report.tickers.some((t) => ASSET_CLASS_BY_TICKER[t] === assetClass)
    ).map((assetClass) => {
      const classTickers = report.tickers.filter((t) => ASSET_CLASS_BY_TICKER[t] === assetClass);
      return {
        assetClass,
        groups: groupByFactorWithinClass(
          classTickers,
          report.weights,
          (t) => FACTOR_PROFILE_BY_TICKER[t]?.style ?? "기타"
        ),
      };
    });
  }, [report.tickers, report.weights]);

  const selectedPeriod = report.returnContribution?.periods.find((p) => p.period === period);

  if (!portfolio) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-10 text-center shadow-sm backdrop-blur">
        <h1 className="text-lg font-semibold text-neutral-900">아직 확정된 포트폴리오가 없어요</h1>
        <p className="mt-2 text-sm text-neutral-500">
          분석 리포트를 보려면 먼저 포트폴리오를 확정해주세요.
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-neutral-900">분석 리포트</h1>
          <p className="text-sm text-neutral-500">
            대시보드에서 다 보여주기엔 밀도가 높은 심층 통계예요. 상관관계, 리스크·수익
            기여도, 팩터 노출도를 함께 살펴보세요.
          </p>
        </div>
        <ReportExportButtons targetId="report-content" />
      </div>

      {report.error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-600">
          {report.error}
        </div>
      )}

      {report.isLoading && !report.correlation && (
        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-10 text-center text-sm text-neutral-400 shadow-sm backdrop-blur">
          심층 통계를 계산하는 중이에요...
        </div>
      )}

      <div id="report-content" className="flex flex-col gap-6">
        {report.correlation && (
          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <h2 className="text-base font-semibold text-neutral-900">자산 간 상관관계</h2>
            <p className="mt-1 text-sm text-neutral-500">
              최근 {report.correlation.lookbackYears}년 일별 수익률 기준(Ledoit-Wolf 축소추정)
              쌍별 상관계수예요. 붉은색이 진할수록 함께 움직이는 정도(분산 효과 낮음)가 크고,
              파란색이 진할수록 반대로 움직이는 정도(분산 효과 큼)가 커요.
            </p>
            <div className="mt-5">
              <CorrelationHeatmap
                tickers={report.correlation.tickers}
                matrix={report.correlation.correlationMatrix}
                weights={report.weights}
              />
            </div>
          </div>
        )}

        {report.riskContribution && (
          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-neutral-900">종목별 리스크 기여도</h2>
                <p className="mt-1 text-sm text-neutral-500">
                  회색 막대는 자본 비중, 색상 막대는 포트폴리오 전체 변동성에 대한 기여
                  비중이에요. 색상 막대가 회색보다 훨씬 길면 비중보다 더 큰 리스크를 지고
                  있다는 뜻이에요.
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-neutral-100 px-3 py-1.5 text-sm font-semibold text-neutral-700">
                포트폴리오 변동성 {report.riskContribution.portfolioVolatility}%
              </span>
            </div>
            <RiskContributionList assets={report.riskContribution.assets} />
          </div>
        )}

        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
          <h2 className="text-base font-semibold text-neutral-900">팩터 노출도</h2>
          <p className="mt-1 text-sm text-neutral-500">
            보유 종목의 지역·스타일/섹터 성격을 현재 비중으로 집계했어요.
          </p>
          <div className="mt-6">
            <h3 className="mb-3 text-sm font-semibold text-neutral-700">지역</h3>
            <FactorExposureBars groups={regionGroups} />
          </div>

          <div className="mt-8 border-t border-neutral-200 pt-6">
            <h3 className="mb-3 text-sm font-semibold text-neutral-700">스타일 / 섹터 (자산군별)</h3>
            <div className="flex flex-col gap-3">
              {styleGroupsByClass.map(({ assetClass, groups }) => {
                const top = [...groups].sort((a, b) => b.pct - a.pct)[0];
                return (
                  <CollapsibleClassGroup
                    key={assetClass}
                    assetClass={assetClass}
                    summary={
                      top && (
                        <span className="text-xs text-neutral-500">
                          {top.label} {top.pct.toFixed(0)}%
                        </span>
                      )
                    }
                  >
                    <FactorExposureBars groups={groups} />
                  </CollapsibleClassGroup>
                );
              })}
            </div>
          </div>
        </div>

        {report.returnContribution && (
          <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-neutral-900">기간별 수익 기여도</h2>
                <p className="mt-1 text-sm text-neutral-500">
                  현재 비중을 그대로 유지했다고 가정할 때, 구간별 종목 수익률이 포트폴리오
                  수익률에 기여한 정도예요(%p).
                </p>
              </div>
              <div className="flex gap-1.5">
                {report.returnContribution.periods.map((p) => (
                  <button
                    key={p.period}
                    type="button"
                    onClick={() => setPeriod(p.period)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      period === p.period
                        ? "border-neutral-900 bg-neutral-900 text-white"
                        : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
                    }`}
                  >
                    {PERIOD_LABELS[p.period]}
                  </button>
                ))}
              </div>
            </div>
            {selectedPeriod ? (
              <>
                <p className="mt-4 text-sm text-neutral-600">
                  {selectedPeriod.startDate} ~ {report.returnContribution.asOf} 포트폴리오 수익률{" "}
                  <span
                    className={`font-semibold ${
                      selectedPeriod.portfolioReturn >= 0 ? "text-rose-500" : "text-sky-600"
                    }`}
                  >
                    {selectedPeriod.portfolioReturn >= 0 ? "+" : ""}
                    {selectedPeriod.portfolioReturn}%
                  </span>
                </p>
                <div className="mt-5">
                  <ReturnContributionBars assets={selectedPeriod.assets} />
                </div>
              </>
            ) : (
              <p className="mt-4 text-sm text-neutral-400">해당 기간 데이터가 부족해요.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
