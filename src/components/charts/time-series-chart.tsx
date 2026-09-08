type Series = {
  label: string;
  color: string;
  points: { date: string; value: number }[];
};

type TimeSeriesChartProps = {
  series: Series[];
  height?: number;
  zeroLine?: boolean;
  valueFormat?: (v: number) => string;
};

const VIEW_WIDTH = 700;
const MARGIN = { top: 16, right: 16, bottom: 28, left: 52 };

export function TimeSeriesChart({
  series,
  height = 220,
  zeroLine = false,
  valueFormat = (v) => v.toFixed(2),
}: TimeSeriesChartProps) {
  const nonEmpty = series.filter((s) => s.points.length > 0);
  if (nonEmpty.length === 0) {
    return <p className="py-10 text-center text-sm text-neutral-400">표시할 데이터가 없어요.</p>;
  }

  const plotWidth = VIEW_WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = height - MARGIN.top - MARGIN.bottom;

  const allValues = nonEmpty.flatMap((s) => s.points.map((p) => p.value));
  const valueMin = zeroLine ? Math.min(0, ...allValues) : Math.min(...allValues);
  const valueMax = Math.max(...allValues);
  const valuePad = (valueMax - valueMin) * 0.08 || 1;
  const yMin = valueMin - valuePad;
  const yMax = valueMax + valuePad;

  const maxLength = Math.max(...nonEmpty.map((s) => s.points.length));

  function xFor(index: number, length: number): number {
    return MARGIN.left + (index / Math.max(1, length - 1)) * plotWidth;
  }

  function yFor(value: number): number {
    const ratio = (value - yMin) / (yMax - yMin || 1);
    return MARGIN.top + plotHeight - ratio * plotHeight;
  }

  const yTicks = [yMin, (yMin + yMax) / 2, yMax];

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${VIEW_WIDTH} ${height}`} className="w-full min-w-[500px]">
        {yTicks.map((t, i) => (
          <g key={i}>
            <line
              x1={MARGIN.left}
              y1={yFor(t)}
              x2={VIEW_WIDTH - MARGIN.right}
              y2={yFor(t)}
              stroke="#f0f0f0"
            />
            <text x={MARGIN.left - 8} y={yFor(t) + 3} textAnchor="end" className="fill-neutral-400 text-[9px]">
              {valueFormat(t)}
            </text>
          </g>
        ))}
        {zeroLine && (
          <line
            x1={MARGIN.left}
            y1={yFor(0)}
            x2={VIEW_WIDTH - MARGIN.right}
            y2={yFor(0)}
            stroke="#a3a3a3"
            strokeDasharray="3 3"
          />
        )}
        <line
          x1={MARGIN.left}
          y1={MARGIN.top}
          x2={MARGIN.left}
          y2={height - MARGIN.bottom}
          stroke="#d4d4d4"
        />
        <line
          x1={MARGIN.left}
          y1={height - MARGIN.bottom}
          x2={VIEW_WIDTH - MARGIN.right}
          y2={height - MARGIN.bottom}
          stroke="#d4d4d4"
        />

        {nonEmpty.map((s) => {
          const path = `M ${s.points
            .map((p, i) => `${xFor(i, maxLength)},${yFor(p.value)}`)
            .join(" L ")}`;
          return <path key={s.label} d={path} fill="none" stroke={s.color} strokeWidth={1.75} />;
        })}

        {nonEmpty.map((s) => (
          <text
            key={s.label}
            x={MARGIN.left + 4}
            y={MARGIN.top + 12 * (nonEmpty.indexOf(s) + 1)}
            className="text-[10px] font-semibold"
            fill={s.color}
          >
            {s.label}
          </text>
        ))}

        {nonEmpty[0].points.length > 1 && (
          <>
            <text x={MARGIN.left} y={height - 6} className="fill-neutral-400 text-[9px]">
              {nonEmpty[0].points[0].date}
            </text>
            <text
              x={VIEW_WIDTH - MARGIN.right}
              y={height - 6}
              textAnchor="end"
              className="fill-neutral-400 text-[9px]"
            >
              {nonEmpty[0].points[nonEmpty[0].points.length - 1].date}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
