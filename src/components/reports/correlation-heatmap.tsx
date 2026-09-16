import { ETF_INFO_BY_TICKER } from "@/lib/recommendation";

type CorrelationHeatmapProps = {
  tickers: string[];
  matrix: number[][];
};

function cellStyle(value: number): { background: string; color: string } {
  const alpha = Math.min(1, Math.abs(value));
  const background = value >= 0 ? `rgba(225, 29, 72, ${alpha})` : `rgba(2, 132, 199, ${alpha})`;
  const color = alpha > 0.55 ? "#ffffff" : "#525252";
  return { background, color };
}

export function CorrelationHeatmap({ tickers, matrix }: CorrelationHeatmapProps) {
  if (tickers.length === 0) {
    return <p className="py-10 text-center text-sm text-neutral-400">표시할 데이터가 없어요.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-[3px] text-center">
        <thead>
          <tr>
            <th className="w-16" />
            {tickers.map((t) => (
              <th
                key={t}
                title={ETF_INFO_BY_TICKER[t]?.name ?? t}
                className="w-11 whitespace-nowrap px-1 py-1 text-[10px] font-medium text-neutral-500"
              >
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tickers.map((rowTicker, i) => (
            <tr key={rowTicker}>
              <th
                title={ETF_INFO_BY_TICKER[rowTicker]?.name ?? rowTicker}
                className="whitespace-nowrap px-2 py-1 text-right text-[10px] font-medium text-neutral-500"
              >
                {rowTicker}
              </th>
              {matrix[i]?.map((value, j) => {
                const { background, color } = cellStyle(value);
                return (
                  <td
                    key={tickers[j]}
                    title={`${rowTicker} vs ${tickers[j]}: ${value.toFixed(2)}`}
                    className="h-11 w-11 rounded-sm text-[11px] font-semibold"
                    style={{ background, color }}
                  >
                    {value.toFixed(2)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
