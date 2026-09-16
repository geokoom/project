"use client";

import { ASSET_CLASSES } from "@/lib/recommendation";
import type { PortfolioRow } from "@/hooks/use-portfolio-snapshot";
import { CollapsibleClassGroup } from "@/components/ui/collapsible-class-group";

export function HoldingsByClass({ rows, isLoading }: { rows: PortfolioRow[]; isLoading: boolean }) {
  return (
    <div className="mt-5 flex flex-col gap-2">
      {ASSET_CLASSES.map((assetClass) => {
        const classRows = rows.filter((r) => r.assetClass === assetClass);
        if (classRows.length === 0) return null;
        const allLoaded = classRows.every((r) => r.currentValue !== null);
        const classValue = allLoaded
          ? classRows.reduce((sum, r) => sum + (r.currentValue ?? 0), 0)
          : null;

        return (
          <CollapsibleClassGroup
            key={assetClass}
            assetClass={assetClass}
            subtitle={`${classRows.length}개 종목`}
            summary={
              <span className="text-sm font-semibold text-neutral-900">
                {classValue !== null
                  ? `${Math.round(classValue).toLocaleString("ko-KR")}원`
                  : isLoading
                    ? "불러오는 중..."
                    : "—"}
              </span>
            }
          >
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead>
                <tr className="text-xs text-neutral-400">
                  <th className="py-2 font-medium">종목명</th>
                  <th className="py-2 text-right font-medium">수량</th>
                  <th className="py-2 text-right font-medium">현재가</th>
                  <th className="py-2 text-right font-medium">일간등락</th>
                  <th className="py-2 text-right font-medium">평가금액</th>
                </tr>
              </thead>
              <tbody>
                {classRows.map((r) => (
                  <tr key={r.holding.ticker} className="border-t border-neutral-50">
                    <td className="py-2">
                      <p className="font-medium text-neutral-900">{r.etf.name}</p>
                      <p className="text-xs text-neutral-400">{r.etf.ticker}</p>
                    </td>
                    <td className="py-2 text-right text-neutral-600">
                      {r.holding.quantity.toFixed(3)}
                    </td>
                    <td className="py-2 text-right text-neutral-600">
                      {r.price ? `${Math.round(r.price.priceKRW).toLocaleString("ko-KR")}원` : "—"}
                    </td>
                    <td
                      className={`py-2 text-right font-medium ${
                        r.price && r.price.changePct >= 0 ? "text-rose-500" : "text-sky-600"
                      }`}
                    >
                      {r.price
                        ? `${r.price.changePct >= 0 ? "+" : ""}${r.price.changePct}%`
                        : isLoading
                          ? "불러오는 중..."
                          : "—"}
                    </td>
                    <td className="py-2 text-right font-semibold text-neutral-900">
                      {r.currentValue
                        ? `${Math.round(r.currentValue).toLocaleString("ko-KR")}원`
                        : "—"}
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
