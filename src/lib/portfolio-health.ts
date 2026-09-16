export type HealthLevel = "excellent" | "good" | "caution" | "risk";

export function getHealthLevel(score: number): { level: HealthLevel; label: string } {
  if (score >= 70) return { level: "excellent", label: "매우 양호" };
  if (score >= 50) return { level: "good", label: "양호" };
  if (score >= 30) return { level: "caution", label: "주의" };
  return { level: "risk", label: "위험" };
}

export const HEALTH_LEVEL_STYLES: Record<HealthLevel, { badge: string; bar: string }> = {
  excellent: { badge: "bg-emerald-100 text-emerald-700", bar: "bg-emerald-500" },
  good: { badge: "bg-sky-100 text-sky-700", bar: "bg-sky-500" },
  caution: { badge: "bg-amber-100 text-amber-700", bar: "bg-amber-500" },
  risk: { badge: "bg-rose-100 text-rose-700", bar: "bg-rose-500" },
};
