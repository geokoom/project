import {
  ASSET_CLASSES,
  CLASS_COLORS,
  CLASS_LABELS,
  type AssetClass,
  type AllocationWeights,
} from "@/lib/recommendation";

type AllocationDonutProps = {
  weights: AllocationWeights;
};

const SIZE = 200;
const STROKE_WIDTH = 28;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type Segment = { assetClass: AssetClass; weight: number; offset: number };

function toSegments(weights: AllocationWeights): Segment[] {
  return ASSET_CLASSES.reduce<Segment[]>((segments, assetClass) => {
    const previous = segments[segments.length - 1];
    const offset = previous ? previous.offset + previous.weight : 0;
    segments.push({ assetClass, weight: weights[assetClass], offset });
    return segments;
  }, []);
}

export function AllocationDonut({ weights }: AllocationDonutProps) {
  const segments = toSegments(weights);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-8">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width={SIZE}
        height={SIZE}
        className="-rotate-90 shrink-0"
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="#e5e5e5"
          strokeWidth={STROKE_WIDTH}
        />
        {segments.map(({ assetClass, weight, offset }) => {
          if (weight <= 0) return null;
          const dash = (weight / 100) * CIRCUMFERENCE;
          const gap = CIRCUMFERENCE - dash;
          const dashOffset = -((offset / 100) * CIRCUMFERENCE);
          return (
            <circle
              key={assetClass}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={CLASS_COLORS[assetClass]}
              strokeWidth={STROKE_WIDTH}
              strokeDasharray={`${dash} ${gap}`}
              strokeDashoffset={dashOffset}
            />
          );
        })}
      </svg>

      <ul className="flex w-full flex-col gap-2.5">
        {ASSET_CLASSES.map((assetClass) => (
          <li key={assetClass} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-neutral-600">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: CLASS_COLORS[assetClass] }}
              />
              {CLASS_LABELS[assetClass]}
            </span>
            <span className="font-semibold text-neutral-900">
              {weights[assetClass]}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
