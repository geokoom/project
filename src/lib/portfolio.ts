import type { AllocationWeights, AssetClass, OptimizationMethod } from "@/lib/recommendation";

export type Holding = {
  ticker: string;
  quantity: number;
  purchasePrice: number;
};

export type ConfirmedPortfolio = {
  method: OptimizationMethod;
  weights: AllocationWeights;
  initialAmount: number;
  confirmedAt: string;
  /** 자산군당 후보 5종목에 균등분산해서 담으므로 자산군마다 보유 종목이 여러 개다. */
  holdings: Record<AssetClass, Holding[]>;
  lastRebalancedAt?: string;
};
