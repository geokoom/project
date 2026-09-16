const PALETTE = [
  "#4f46e5",
  "#059669",
  "#0284c7",
  "#d97706",
  "#e11d48",
  "#7c3aed",
  "#0891b2",
  "#ca8a04",
];

export type FactorGroup = { label: string; pct: number };

export function FactorExposureBars({ groups }: { groups: FactorGroup[] }) {
  if (groups.length === 0) {
    return <p className="py-6 text-center text-sm text-neutral-400">표시할 데이터가 없어요.</p>;
  }

  const sorted = [...groups].sort((a, b) => b.pct - a.pct);

  return (
    <div className="flex flex-col gap-3">
      {sorted.map((g, i) => (
        <div key={g.label}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 font-medium text-neutral-700">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: PALETTE[i % PALETTE.length] }}
              />
              {g.label}
            </span>
            <span className="text-neutral-500">{g.pct.toFixed(1)}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-100">
            <div
              className="h-2.5 rounded-full"
              style={{
                width: `${Math.min(100, g.pct)}%`,
                backgroundColor: PALETTE[i % PALETTE.length],
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
