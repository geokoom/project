type CorrelationHeatmapProps = {
  tickers: string[];
  labels: Record<string, string>;
  correlation: Record<string, Record<string, number>>;
};

function colorFor(value: number): string {
  // -1(파랑) ~ 0(흰색) ~ +1(빨강)
  if (value >= 0) {
    const alpha = Math.min(1, value);
    return `rgba(225, 29, 72, ${alpha})`;
  }
  const alpha = Math.min(1, -value);
  return `rgba(2, 132, 199, ${alpha})`;
}

export function CorrelationHeatmap({ tickers, labels, correlation }: CorrelationHeatmapProps) {
  return (
    <div className="overflow-x-auto">
      <table className="border-collapse text-xs">
        <thead>
          <tr>
            <th className="w-20" />
            {tickers.map((t) => (
              <th key={t} className="px-1 pb-1 text-center font-medium text-neutral-500">
                {labels[t] ?? t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tickers.map((rowTicker) => (
            <tr key={rowTicker}>
              <td className="pr-2 text-right font-medium text-neutral-500">
                {labels[rowTicker] ?? rowTicker}
              </td>
              {tickers.map((colTicker) => {
                const value = correlation[rowTicker]?.[colTicker] ?? 0;
                return (
                  <td key={colTicker} className="p-0.5">
                    <div
                      className="flex h-10 w-14 items-center justify-center rounded text-[10px] font-semibold text-neutral-900"
                      style={{ backgroundColor: colorFor(value) }}
                    >
                      {value.toFixed(2)}
                    </div>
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
