import type { RiskGrade } from "@/lib/onboarding";

export type AssetClass =
  | "domesticEquity"
  | "intlEquity"
  | "domesticBond"
  | "intlBond"
  | "alternative";

export type OptimizationMethod = "meanVariance" | "minVariance" | "riskParity";

export type AllocationWeights = Record<AssetClass, number>;

export const ASSET_CLASSES: AssetClass[] = [
  "domesticEquity",
  "intlEquity",
  "domesticBond",
  "intlBond",
  "alternative",
];

export const CLASS_LABELS: Record<AssetClass, string> = {
  domesticEquity: "국내주식",
  intlEquity: "해외주식",
  domesticBond: "국내채권",
  intlBond: "해외채권",
  alternative: "대체자산",
};

export const CLASS_COLORS: Record<AssetClass, string> = {
  domesticEquity: "#4f46e5",
  intlEquity: "#059669",
  domesticBond: "#0284c7",
  intlBond: "#d97706",
  alternative: "#e11d48",
};

export const METHOD_LABELS: Record<OptimizationMethod, string> = {
  meanVariance: "평균-분산 최적화",
  minVariance: "최소분산",
  riskParity: "리스크패리티",
};

export type EtfInfo = {
  ticker: string;
  name: string;
  expenseRatio: number;
  /** KRX-listed tickers are priced via pykrx; US-listed tickers via yfinance. */
  market: "KRX" | "US";
};

export const ETF_BY_CLASS: Record<AssetClass, EtfInfo> = {
  domesticEquity: {
    ticker: "069500",
    name: "KODEX 200",
    expenseRatio: 0.15,
    market: "KRX",
  },
  intlEquity: {
    ticker: "VOO",
    name: "Vanguard S&P 500 ETF",
    expenseRatio: 0.03,
    market: "US",
  },
  domesticBond: {
    ticker: "152380",
    name: "KODEX 국고채10년",
    expenseRatio: 0.05,
    market: "KRX",
  },
  intlBond: {
    ticker: "IEF",
    name: "iShares 7-10 Year Treasury Bond ETF",
    expenseRatio: 0.15,
    market: "US",
  },
  alternative: {
    ticker: "132030",
    name: "TIGER 골드선물(H)",
    expenseRatio: 0.68,
    market: "KRX",
  },
};

const ASSET_ASSUMPTIONS: Record<AssetClass, { expectedReturn: number; volatility: number }> = {
  domesticEquity: { expectedReturn: 7.0, volatility: 17 },
  intlEquity: { expectedReturn: 8.5, volatility: 16 },
  domesticBond: { expectedReturn: 3.0, volatility: 3.5 },
  intlBond: { expectedReturn: 3.8, volatility: 6 },
  alternative: { expectedReturn: 4.5, volatility: 14 },
};

const RISK_FREE_RATE = 3.0;
const DIVERSIFICATION_FACTOR = 0.82;

const ALLOCATIONS: Record<RiskGrade, Record<OptimizationMethod, AllocationWeights>> = {
  conservative: {
    meanVariance: {
      domesticEquity: 15,
      intlEquity: 15,
      domesticBond: 35,
      intlBond: 25,
      alternative: 10,
    },
    minVariance: {
      domesticEquity: 10,
      intlEquity: 10,
      domesticBond: 40,
      intlBond: 30,
      alternative: 10,
    },
    riskParity: {
      domesticEquity: 8,
      intlEquity: 8,
      domesticBond: 38,
      intlBond: 31,
      alternative: 15,
    },
  },
  neutral: {
    meanVariance: {
      domesticEquity: 25,
      intlEquity: 30,
      domesticBond: 20,
      intlBond: 15,
      alternative: 10,
    },
    minVariance: {
      domesticEquity: 18,
      intlEquity: 22,
      domesticBond: 27,
      intlBond: 21,
      alternative: 12,
    },
    riskParity: {
      domesticEquity: 15,
      intlEquity: 18,
      domesticBond: 30,
      intlBond: 25,
      alternative: 12,
    },
  },
  aggressive: {
    meanVariance: {
      domesticEquity: 35,
      intlEquity: 45,
      domesticBond: 7,
      intlBond: 3,
      alternative: 10,
    },
    minVariance: {
      domesticEquity: 28,
      intlEquity: 37,
      domesticBond: 13,
      intlBond: 7,
      alternative: 15,
    },
    riskParity: {
      domesticEquity: 22,
      intlEquity: 30,
      domesticBond: 20,
      intlBond: 13,
      alternative: 15,
    },
  },
};

export function getAllocation(
  grade: RiskGrade,
  method: OptimizationMethod
): AllocationWeights {
  return ALLOCATIONS[grade][method];
}

export type ExpectedPerformance = {
  expectedReturn: number;
  expectedVolatility: number;
  sharpeRatio: number;
};

export function getExpectedPerformance(weights: AllocationWeights): ExpectedPerformance {
  let expectedReturn = 0;
  let simpleVolatility = 0;

  for (const assetClass of ASSET_CLASSES) {
    const weight = weights[assetClass] / 100;
    const assumption = ASSET_ASSUMPTIONS[assetClass];
    expectedReturn += weight * assumption.expectedReturn;
    simpleVolatility += weight * assumption.volatility;
  }

  const expectedVolatility = simpleVolatility * DIVERSIFICATION_FACTOR;
  const sharpeRatio = (expectedReturn - RISK_FREE_RATE) / expectedVolatility;

  return {
    expectedReturn: Math.round(expectedReturn * 10) / 10,
    expectedVolatility: Math.round(expectedVolatility * 10) / 10,
    sharpeRatio: Math.round(sharpeRatio * 100) / 100,
  };
}

export type AchievabilityLevel = "high" | "moderate" | "low";

export function getAchievability(
  expectedReturn: number,
  targetReturn: number
): { level: AchievabilityLevel; label: string } {
  if (expectedReturn >= targetReturn) {
    return { level: "high", label: "목표 수익률 달성 가능성 높음" };
  }
  if (expectedReturn >= targetReturn - 1) {
    return { level: "moderate", label: "목표 수익률에 근접" };
  }
  return { level: "low", label: "목표 수익률 대비 보수적인 배분" };
}
