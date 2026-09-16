import { ASSET_CLASSES, ASSET_CLASS_BY_TICKER, ETF_INFO_BY_TICKER } from "@/lib/recommendation";
import { CollapsibleClassGroup } from "@/components/ui/collapsible-class-group";
import type { RiskContributionAsset } from "@/lib/market-api";

export function RiskContributionList({ assets }: { assets: RiskContributionAsset[] }) {
  return (
    <div className="mt-5 flex flex-col gap-2">
      {ASSET_CLASSES.map((assetClass) => {
        const classAssets = assets.filter((a) => ASSET_CLASS_BY_TICKER[a.ticker] === assetClass);
        if (classAssets.length === 0) return null;
        const classWeight = classAssets.reduce((sum, a) => sum + a.weight, 0);
        const classRisk = classAssets.reduce((sum, a) => sum + a.riskContributionPct, 0);
        const concentrated = classRisk > classWeight + 5;

        return (
          <CollapsibleClassGroup
            key={assetClass}
            assetClass={assetClass}
            subtitle={`비중 ${classWeight.toFixed(1)}%`}
            summary={
              <span
                className={`text-sm font-semibold ${concentrated ? "text-rose-500" : "text-neutral-900"}`}
              >
                리스크 {classRisk.toFixed(1)}%
              </span>
            }
          >
            <div className="flex flex-col gap-3 py-1">
              {classAssets.map((a) => {
                const etf = ETF_INFO_BY_TICKER[a.ticker];
                const isConcentrated = a.riskContributionPct > a.weight * 1.3 && a.riskContributionPct > 5;
                return (
                  <div key={a.ticker}>
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-1 text-sm">
                      <span className="text-neutral-700">
                        {etf?.name ?? a.ticker}
                        {isConcentrated && (
                          <span className="ml-1.5 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-600">
                            리스크 집중
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-neutral-500">
                        비중 {a.weight.toFixed(1)}% · 리스크 기여 {a.riskContributionPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-neutral-100">
                      <div
                        className="absolute h-2.5 rounded-full bg-neutral-300"
                        style={{ width: `${Math.min(100, a.weight)}%` }}
                      />
                      <div
                        className={`absolute h-2.5 rounded-full opacity-80 ${
                          isConcentrated ? "bg-rose-500" : "bg-indigo-500"
                        }`}
                        style={{ width: `${Math.min(100, a.riskContributionPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CollapsibleClassGroup>
        );
      })}
    </div>
  );
}
