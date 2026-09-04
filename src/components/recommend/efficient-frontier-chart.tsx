type EfficientFrontierChartProps = {
  portfolioVolatility: number;
  portfolioReturn: number;
};

const VIEW_WIDTH = 420;
const VIEW_HEIGHT = 260;
const MARGIN = { top: 20, right: 20, bottom: 36, left: 44 };
const PLOT_WIDTH = VIEW_WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = VIEW_HEIGHT - MARGIN.top - MARGIN.bottom;

const VOL_MIN = 2;
const VOL_MAX = 22;
const RETURN_MIN = 1;
const RETURN_MAX = 9;

function xForVol(vol: number): number {
  const ratio = (vol - VOL_MIN) / (VOL_MAX - VOL_MIN);
  return MARGIN.left + ratio * PLOT_WIDTH;
}

function yForReturn(ret: number): number {
  const ratio = (ret - RETURN_MIN) / (RETURN_MAX - RETURN_MIN);
  return MARGIN.top + PLOT_HEIGHT - ratio * PLOT_HEIGHT;
}

function frontierReturn(vol: number): number {
  const t = (vol - VOL_MIN) / (VOL_MAX - VOL_MIN);
  return 1.5 + 6 * Math.sqrt(t);
}

// Deterministic pseudo-random in [0, 1), seeded by index — keeps the
// illustrative cloud stable across renders without relying on Math.random.
function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

const FRONTIER_PATH = (() => {
  const steps = 24;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const vol = VOL_MIN + ((VOL_MAX - VOL_MIN) * i) / steps;
    return `${xForVol(vol)},${yForReturn(frontierReturn(vol))}`;
  });
  return `M ${points.join(" L ")}`;
})();

const CLOUD_POINTS = Array.from({ length: 45 }, (_, i) => {
  const vol = VOL_MIN + 2 + pseudoRandom(i * 3.1) * (VOL_MAX - VOL_MIN - 4);
  const maxReturn = frontierReturn(vol);
  const ret = RETURN_MIN + pseudoRandom(i * 7.7 + 1) * (maxReturn - RETURN_MIN) * 0.88;
  return { vol, ret };
});

export function EfficientFrontierChart({
  portfolioVolatility,
  portfolioReturn,
}: EfficientFrontierChartProps) {
  return (
    <svg viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} className="w-full">
      {/* axes */}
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

      {/* feasible portfolio cloud */}
      {CLOUD_POINTS.map((p, i) => (
        <circle
          key={i}
          cx={xForVol(p.vol)}
          cy={yForReturn(p.ret)}
          r={2.5}
          fill="#d4d4d4"
        />
      ))}

      {/* efficient frontier curve */}
      <path d={FRONTIER_PATH} fill="none" stroke="#a3a3a3" strokeWidth={1.5} />

      {/* recommended portfolio position */}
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
