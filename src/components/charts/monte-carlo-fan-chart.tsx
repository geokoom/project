type MonteCarloFanChartProps = {
  timeYears: number[];
  samplePaths: number[][];
  medianPath: number[];
  p10Path: number[];
  p90Path: number[];
  goalAmount: number | null;
  valueFormat: (v: number) => string;
};

const VIEW_WIDTH = 700;
const HEIGHT = 280;
const MARGIN = { top: 16, right: 16, bottom: 28, left: 64 };

export function MonteCarloFanChart({
  timeYears,
  samplePaths,
  medianPath,
  p10Path,
  p90Path,
  goalAmount,
  valueFormat,
}: MonteCarloFanChartProps) {
  if (timeYears.length === 0) {
    return <p className="py-10 text-center text-sm text-neutral-400">표시할 데이터가 없어요.</p>;
  }

  const plotWidth = VIEW_WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;

  const allValues = [
    ...samplePaths.flat(),
    ...medianPath,
    ...p10Path,
    ...p90Path,
    ...(goalAmount ? [goalAmount] : []),
  ];
  const valueMin = Math.min(0, ...allValues);
  const valueMax = Math.max(...allValues);
  const pad = (valueMax - valueMin) * 0.05 || 1;
  const yMin = valueMin - pad;
  const yMax = valueMax + pad;

  function xFor(i: number): number {
    return MARGIN.left + (i / (timeYears.length - 1 || 1)) * plotWidth;
  }
  function yFor(v: number): number {
    const ratio = (v - yMin) / (yMax - yMin || 1);
    return MARGIN.top + plotHeight - ratio * plotHeight;
  }

  function pathFor(values: number[]): string {
    return `M ${values.map((v, i) => `${xFor(i)},${yFor(v)}`).join(" L ")}`;
  }

  const yTicks = [yMin, (yMin + yMax) / 2, yMax];

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${VIEW_WIDTH} ${HEIGHT}`} className="w-full min-w-[500px]">
        {yTicks.map((t, i) => (
          <g key={i}>
            <line x1={MARGIN.left} y1={yFor(t)} x2={VIEW_WIDTH - MARGIN.right} y2={yFor(t)} stroke="#f0f0f0" />
            <text x={MARGIN.left - 8} y={yFor(t) + 3} textAnchor="end" className="fill-neutral-400 text-[9px]">
              {valueFormat(t)}
            </text>
          </g>
        ))}
        <line x1={MARGIN.left} y1={MARGIN.top} x2={MARGIN.left} y2={HEIGHT - MARGIN.bottom} stroke="#d4d4d4" />
        <line
          x1={MARGIN.left}
          y1={HEIGHT - MARGIN.bottom}
          x2={VIEW_WIDTH - MARGIN.right}
          y2={HEIGHT - MARGIN.bottom}
          stroke="#d4d4d4"
        />

        {samplePaths.map((path, i) => (
          <path key={i} d={pathFor(path)} fill="none" stroke="#c7c7f5" strokeWidth={0.75} opacity={0.6} />
        ))}

        <path d={pathFor(p90Path)} fill="none" stroke="#a5b4fc" strokeWidth={1.75} strokeDasharray="4 3" />
        <path d={pathFor(p10Path)} fill="none" stroke="#a5b4fc" strokeWidth={1.75} strokeDasharray="4 3" />
        <path d={pathFor(medianPath)} fill="none" stroke="#4338ca" strokeWidth={2.5} />

        {goalAmount !== null && (
          <>
            <line
              x1={MARGIN.left}
              y1={yFor(goalAmount)}
              x2={VIEW_WIDTH - MARGIN.right}
              y2={yFor(goalAmount)}
              stroke="#e11d48"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text
              x={VIEW_WIDTH - MARGIN.right}
              y={yFor(goalAmount) - 5}
              textAnchor="end"
              className="fill-rose-600 text-[10px] font-semibold"
            >
              목표 자금
            </text>
          </>
        )}

        <text x={MARGIN.left} y={HEIGHT - 6} className="fill-neutral-400 text-[9px]">
          0년
        </text>
        <text x={VIEW_WIDTH - MARGIN.right} y={HEIGHT - 6} textAnchor="end" className="fill-neutral-400 text-[9px]">
          {timeYears[timeYears.length - 1]}년
        </text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-neutral-500">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-indigo-700" /> 중앙값 경로
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-indigo-300" /> 상위 10% / 하위 10%
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-indigo-200" /> 시나리오 경로 표본
        </span>
        {goalAmount !== null && (
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-rose-500" /> 목표 자금
          </span>
        )}
      </div>
    </div>
  );
}
