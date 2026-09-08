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
