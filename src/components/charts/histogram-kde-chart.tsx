type HistogramKdeChartProps = {
  binEdges: number[];
  counts: number[];
  kdeX: number[];
  kdeDensity: number[];
  goalAmount: number | null;
  valueFormat: (v: number) => string;
};

const VIEW_WIDTH = 700;
const HEIGHT = 220;
const MARGIN = { top: 16, right: 16, bottom: 32, left: 16 };

export function HistogramKdeChart({
  binEdges,
  counts,
  kdeX,
  kdeDensity,
  goalAmount,
  valueFormat,
}: HistogramKdeChartProps) {
  if (binEdges.length < 2) {
    return <p className="py-10 text-center text-sm text-neutral-400">표시할 데이터가 없어요.</p>;
  }

  const plotWidth = VIEW_WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;

  const xMin = binEdges[0];
  const xMax = binEdges[binEdges.length - 1];
  const maxCount = Math.max(...counts, 1);
  const maxDensity = Math.max(...kdeDensity, 1e-9);

  function xFor(v: number): number {
    const ratio = (v - xMin) / (xMax - xMin || 1);
    return MARGIN.left + ratio * plotWidth;
  }
  function yForCount(c: number): number {
    return MARGIN.top + plotHeight - (c / maxCount) * plotHeight;
  }
  function yForDensity(d: number): number {
    return MARGIN.top + plotHeight - (d / maxDensity) * plotHeight;
  }

  const kdePath = `M ${kdeX.map((x, i) => `${xFor(x)},${yForDensity(kdeDensity[i])}`).join(" L ")}`;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${VIEW_WIDTH} ${HEIGHT}`} className="w-full min-w-[500px]">
        <line
          x1={MARGIN.left}
          y1={HEIGHT - MARGIN.bottom}
          x2={VIEW_WIDTH - MARGIN.right}
          y2={HEIGHT - MARGIN.bottom}
          stroke="#d4d4d4"
        />

        {counts.map((c, i) => {
          const x0 = xFor(binEdges[i]);
          const x1 = xFor(binEdges[i + 1]);
          return (
            <rect
              key={i}
              x={x0}
              y={yForCount(c)}
              width={Math.max(0, x1 - x0 - 1)}
              height={HEIGHT - MARGIN.bottom - yForCount(c)}
              fill="#c7d2fe"
            />
          );
        })}

        <path d={kdePath} fill="none" stroke="#4338ca" strokeWidth={2} />

        {goalAmount !== null && goalAmount >= xMin && goalAmount <= xMax && (
          <>
            <line
              x1={xFor(goalAmount)}
              y1={MARGIN.top}
              x2={xFor(goalAmount)}
              y2={HEIGHT - MARGIN.bottom}
              stroke="#e11d48"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text
              x={xFor(goalAmount) + 4}
              y={MARGIN.top + 10}
              className="fill-rose-600 text-[10px] font-semibold"
            >
              목표
            </text>
          </>
        )}

        <text x={MARGIN.left} y={HEIGHT - 8} className="fill-neutral-400 text-[9px]">
          {valueFormat(xMin)}
        </text>
        <text x={VIEW_WIDTH - MARGIN.right} y={HEIGHT - 8} textAnchor="end" className="fill-neutral-400 text-[9px]">
          {valueFormat(xMax)}
        </text>
      </svg>
    </div>
  );
}
