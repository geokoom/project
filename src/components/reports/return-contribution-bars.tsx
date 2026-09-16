import { ETF_INFO_BY_TICKER } from "@/lib/recommendation";
import type { ReturnContributionAsset } from "@/lib/market-api";

export function ReturnContributionBars({ assets }: { assets: ReturnContributionAsset[] }) {
  if (assets.length === 0) {
    return <p className="py-6 text-center text-sm text-neutral-400">표시할 데이터가 없어요.</p>;
  }

  const maxAbs = Math.max(0.01, ...assets.map((a) => Math.abs(a.contribution)));
  const sorted = [...assets].sort((a, b) => b.contribution - a.contribution);

  return (
    <div className="flex flex-col gap-2.5">
      {sorted.map((a) => {
        const etf = ETF_INFO_BY_TICKER[a.ticker];
        const widthPct = (Math.abs(a.contribution) / maxAbs) * 50;
        const isPositive = a.contribution >= 0;
        return (
          <div key={a.ticker} className="flex items-center gap-3 text-sm">
            <span className="w-28 shrink-0 truncate text-neutral-600" title={etf?.name ?? a.ticker}>
              {etf?.name ?? a.ticker}
            </span>
            <div className="relative h-4 flex-1">
              <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-neutral-300" />
              <div
                className={`absolute top-0 h-4 rounded-sm ${isPositive ? "bg-rose-500" : "bg-sky-500"}`}
                style={
                  isPositive
                    ? { left: "50%", width: `${widthPct}%` }
                    : { right: "50%", width: `${widthPct}%` }
                }
              />
            </div>
            <span
              className={`w-16 shrink-0 text-right font-semibold ${
                isPositive ? "text-rose-500" : "text-sky-600"
              }`}
            >
              {isPositive ? "+" : ""}
              {a.contribution.toFixed(2)}%p
            </span>
          </div>
        );
      })}
    </div>
  );
}
