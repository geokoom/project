"use client";

import { ASSET_CLASSES, ETF_CANDIDATES_BY_CLASS, type AllocationWeights } from "@/lib/recommendation";
import { CollapsibleClassGroup } from "@/components/ui/collapsible-class-group";

const MARKET_LABELS: Record<"KRX" | "US", string> = { KRX: "국내", US: "해외" };

export function AllocationByClass({ weights }: { weights: AllocationWeights }) {
  return (
    <div className="mt-5 flex flex-col gap-2">
      {ASSET_CLASSES.map((assetClass) => {
        const candidates = ETF_CANDIDATES_BY_CLASS[assetClass];
        const perTickerWeight = weights[assetClass] / candidates.length;

        return (
          <CollapsibleClassGroup
            key={assetClass}
            assetClass={assetClass}
            subtitle={`${candidates.length}개 종목`}
            summary={
              <span className="text-sm font-semibold text-neutral-900">{weights[assetClass]}%</span>
            }
          >
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead>
                <tr className="text-xs text-neutral-400">
                  <th className="py-2 font-medium">티커</th>
                  <th className="py-2 font-medium">종목명</th>
                  <th className="py-2 font-medium">시장</th>
                  <th className="py-2 text-right font-medium">비중</th>
                  <th className="py-2 text-right font-medium">운용보수</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((etf) => (
                  <tr key={etf.ticker} className="border-t border-neutral-50">
                    <td className="py-2 text-neutral-500">{etf.ticker}</td>
                    <td className="py-2 font-medium text-neutral-900">{etf.name}</td>
                    <td className="py-2 text-neutral-500">
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">
                        {MARKET_LABELS[etf.market]}
                      </span>
                    </td>
                    <td className="py-2 text-right font-semibold text-neutral-900">
                      {perTickerWeight.toFixed(2)}%
                    </td>
                    <td className="py-2 text-right text-neutral-500">
                      {etf.expenseRatio.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CollapsibleClassGroup>
        );
      })}
    </div>
  );
}
