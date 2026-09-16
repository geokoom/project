export type RebalancingStatus = "normal" | "watch" | "action";

export const STATUS_STYLES: Record<
  RebalancingStatus,
  { label: string; badge: string; bar: string }
> = {
  normal: { label: "정상", badge: "bg-emerald-100 text-emerald-700", bar: "bg-emerald-500" },
  watch: { label: "주의", badge: "bg-amber-100 text-amber-700", bar: "bg-amber-500" },
  action: {
    label: "리밸런싱 필요",
    badge: "bg-rose-100 text-rose-700",
    bar: "bg-rose-500",
  },
};

export function getRebalancingStatus(maxAbsDeviationPct: number): RebalancingStatus {
  if (maxAbsDeviationPct <= 5) return "normal";
  if (maxAbsDeviationPct <= 10) return "watch";
  return "action";
}

// ---------------------------------------------------------------------------
// 임계값 설정
// ---------------------------------------------------------------------------

export type ThresholdMethod = "absolute" | "relative";
export type ThresholdScope = "perClass" | "portfolio";
export type AlertFrequency = "daily" | "weekly";

export type RebalancingSettings = {
  method: ThresholdMethod;
  threshold: number; // absolute: %p 단위, relative: 목표 비중 대비 % 단위
  scope: ThresholdScope;
  alertFrequency: AlertFrequency;
  alertEmail: boolean;
  alertPush: boolean;
};

export const DEFAULT_REBALANCING_SETTINGS: RebalancingSettings = {
  method: "absolute",
  threshold: 5,
  scope: "perClass",
  alertFrequency: "weekly",
  alertEmail: true,
  alertPush: false,
};

// 설정 자체는 rebalancing_settings 테이블에 저장한다
// (src/app/actions/rebalancing-settings.ts + src/hooks/use-rebalancing-settings.ts 참고).

/** 자산군의 이탈이 설정된 임계값을 넘었는지 판단한다. */
export function isBreached(
  deviationPct: number,
  targetWeight: number,
  settings: RebalancingSettings
): boolean {
  if (settings.method === "absolute") {
    return Math.abs(deviationPct) > settings.threshold;
  }
  if (targetWeight <= 0) return false;
  const relativeDeviation = (Math.abs(deviationPct) / targetWeight) * 100;
  return relativeDeviation > settings.threshold;
}

// ---------------------------------------------------------------------------
// 임계값 설계: 비용-리스크 트레이드오프 (PRD 보완 §3)
// ---------------------------------------------------------------------------

/** 매수/매도 시 가정하는 거래비용률(수수료+슬리피지 근사치). */
export const TRADING_COST_RATE = 0.0015;

/**
 * 실제 과거 시계열로 임계값별 최적 리밸런싱 빈도를 백테스트하려면 별도의
 * 히스토리컬 데이터 파이프라인이 필요하다 (PRD 보완 §7). 아직 그 계층이
 * 없으므로, 여기서는 "임계값이 좁을수록 리밸런싱이 잦아지고 거래비용이
 * 늘어난다"는 정성적 관계를 대표적인 가정으로 정량화한 예시 모델을 쓴다.
 */
export type TradeoffRow = {
  threshold: number;
  estimatedAnnualRebalances: number;
  estimatedAnnualCost: number;
  avgAllowedDeviation: number;
};

const TRADEOFF_CALIBRATION_CONSTANT = 30; // threshold=5%p일 때 연 6회 근사
const AVG_TRADE_FRACTION_PER_REBALANCE = 0.15; // 1회 리밸런싱 시 포트폴리오의 약 15%가 매매된다고 가정

export function getThresholdTradeoffTable(
  totalPortfolioValue: number,
  thresholds: number[] = [3, 5, 8, 10, 15]
): TradeoffRow[] {
  return thresholds.map((threshold) => {
    const estimatedAnnualRebalances = Math.max(
      1,
      Math.round(TRADEOFF_CALIBRATION_CONSTANT / threshold)
    );
    const tradedValuePerRebalance = totalPortfolioValue * AVG_TRADE_FRACTION_PER_REBALANCE;
    const estimatedAnnualCost =
      estimatedAnnualRebalances * tradedValuePerRebalance * TRADING_COST_RATE;
    return {
      threshold,
      estimatedAnnualRebalances,
      estimatedAnnualCost,
      avgAllowedDeviation: threshold,
    };
  });
}
