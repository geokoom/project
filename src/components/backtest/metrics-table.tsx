import type { BacktestMetrics } from "@/lib/market-api";

const ROWS: { key: keyof BacktestMetrics; label: string; suffix?: string; help?: string }[] = [
  { key: "totalReturn", label: "누적수익률", suffix: "%" },
  { key: "cagr", label: "CAGR (연평균)", suffix: "%" },
  { key: "mdd", label: "최대낙폭 (MDD)", suffix: "%" },
  { key: "volatility", label: "변동성 (연환산)", suffix: "%" },
  { key: "sharpeRatio", label: "샤프지수" },
  { key: "sortinoRatio", label: "소르티노 비율", help: "하방 변동성만 반영한 위험조정수익률" },
  { key: "var95", label: "VaR (95%)", suffix: "%", help: "95% 신뢰수준에서 하루 최대 예상 손실" },
  { key: "cvar95", label: "CVaR (95%)", suffix: "%", help: "VaR를 넘어선 손실 발생 시 평균 손실" },
  { key: "winRate", label: "승률", suffix: "%" },
];

export function MetricsTable({
  portfolio,
  benchmark,
  benchmarkLabel,
}: {
  portfolio: BacktestMetrics;
  benchmark: BacktestMetrics;
  benchmarkLabel: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-left text-sm">
        <thead>
          <tr className="border-b border-neutral-200 text-xs text-neutral-400">
            <th className="py-2 font-medium">지표</th>
            <th className="py-2 text-right font-medium">포트폴리오</th>
            <th className="py-2 text-right font-medium">{benchmarkLabel}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.key} className="border-b border-neutral-100">
              <td className="py-2.5 text-neutral-600">
                {row.label}
                {row.help && <span className="ml-1 text-xs text-neutral-400">({row.help})</span>}
              </td>
              <td className="py-2.5 text-right font-semibold text-neutral-900">
                {portfolio[row.key]}
                {row.suffix ?? ""}
              </td>
              <td className="py-2.5 text-right text-neutral-500">
                {benchmark[row.key]}
                {row.suffix ?? ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
