import type { FrontierPoint } from "@/lib/market-api";

type EfficientFrontierChartProps = {
  frontierPoints: FrontierPoint[];
  portfolioVolatility: number;
  portfolioReturn: number;
};

const VIEW_WIDTH = 420;
const VIEW_HEIGHT = 260;
const MARGIN = { top: 20, right: 20, bottom: 36, left: 48 };
const PLOT_WIDTH = VIEW_WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = VIEW_HEIGHT - MARGIN.top - MARGIN.bottom;

export function EfficientFrontierChart({
  frontierPoints,
  portfolioVolatility,
  portfolioReturn,
}: EfficientFrontierChartProps) {
  if (frontierPoints.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-neutral-400">
        효율적 투자선을 계산할 데이터가 부족해요.
      </p>
    );
  }

  const allVols = [...frontierPoints.map((p) => p.expectedVolatility), portfolioVolatility];
  const allReturns = [...frontierPoints.map((p) => p.expectedReturn), portfolioReturn];
  const volMin = Math.min(...allVols) * 0.9;
  const volMax = Math.max(...allVols) * 1.1;
  const returnMin = Math.min(...allReturns) * 0.9;
  const returnMax = Math.max(...allReturns) * 1.1;

  function xForVol(vol: number): number {
    const ratio = (vol - volMin) / (volMax - volMin || 1);
    return MARGIN.left + ratio * PLOT_WIDTH;
  }

  function yForReturn(ret: number): number {
    const ratio = (ret - returnMin) / (returnMax - returnMin || 1);
    return MARGIN.top + PLOT_HEIGHT - ratio * PLOT_HEIGHT;
  }

  const sortedPoints = [...frontierPoints].sort(
    (a, b) => a.expectedVolatility - b.expectedVolatility
  );
  const frontierPath = `M ${sortedPoints
    .map((p) => `${xForVol(p.expectedVolatility)},${yForReturn(p.expectedReturn)}`)
    .join(" L ")}`;

  return (
    <svg viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} className="w-full">
      <line
        x1={MARGIN.left}
        y1={MARGIN.top}
        x2={MARGIN.left}
        y2={VIEW_HEIGHT - MARGIN.bottom}
        stroke="#d4d4d4"
      />
      <line
        x1={MARGIN.left}
        y1={VIEW_HEIGHT - MARGIN.bottom}
        x2={VIEW_WIDTH - MARGIN.right}
        y2={VIEW_HEIGHT - MARGIN.bottom}
        stroke="#d4d4d4"
      />
      <text
        x={MARGIN.left + PLOT_WIDTH / 2}
        y={VIEW_HEIGHT - 6}
        textAnchor="middle"
        className="fill-neutral-400 text-[10px]"
      >
        기대변동성 (%)
      </text>
      <text
        x={12}
        y={MARGIN.top + PLOT_HEIGHT / 2}
        textAnchor="middle"
        transform={`rotate(-90 12 ${MARGIN.top + PLOT_HEIGHT / 2})`}
        className="fill-neutral-400 text-[10px]"
      >
        기대수익률 (%)
      </text>

      {sortedPoints.map((p, i) => (
        <circle
          key={i}
          cx={xForVol(p.expectedVolatility)}
          cy={yForReturn(p.expectedReturn)}
          r={2}
          fill="#a3a3a3"
        />
      ))}
      <path d={frontierPath} fill="none" stroke="#a3a3a3" strokeWidth={1.5} />

      <circle
        cx={xForVol(portfolioVolatility)}
        cy={yForReturn(portfolioReturn)}
        r={7}
        fill="#4f46e5"
        stroke="white"
        strokeWidth={2}
      />
      <text
        x={xForVol(portfolioVolatility) + 10}
        y={yForReturn(portfolioReturn) - 8}
        className="fill-indigo-600 text-[11px] font-semibold"
      >
        내 추천 포트폴리오
      </text>
    </svg>
  );
}
