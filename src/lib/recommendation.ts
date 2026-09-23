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

export const METHOD_DESCRIPTIONS: Record<OptimizationMethod, string> = {
  meanVariance:
    "기대수익 대비 위험이 가장 효율적인 조합을 찾아요. 과거 수익률 예측이 맞을수록 성과가 좋지만, 예측이 빗나가면 편차도 커요.",
  minVariance:
    "수익률 예측은 쓰지 않고 변동성(리스크)만 최소화해요. 가장 안정적이지만 상승장에서는 덜 오를 수 있어요.",
  riskParity:
    "자산군마다 포트폴리오 전체 리스크에 기여하는 정도를 비슷하게 맞춰요. 특정 자산군에 리스크가 쏠리는 걸 막아줘요.",
};

export type EtfInfo = {
  ticker: string;
  name: string;
  expenseRatio: number;
  /** KRX-listed tickers are priced via pykrx; US-listed tickers via yfinance. */
  market: "KRX" | "US";
};

/**
 * 자산군마다 성격이 다른(추적지수·업종·듀레이션이 겹치지 않는) 대표 종목
 * 5개를 후보로 둔다. 자산군 비중은 온보딩 위험 선호도로 최적화하고, 그
 * 비중을 이 5개 후보에 균등분산해서 담아 자산군 내부에서도 분산투자가
 * 되게 한다 — 종목 하나에 쏠린 리스크를 줄이는 게 목적.
 */
export const ETF_CANDIDATES_BY_CLASS: Record<AssetClass, EtfInfo[]> = {
  domesticEquity: [
    { ticker: "069500", name: "KODEX 200", expenseRatio: 0.15, market: "KRX" },
    { ticker: "229200", name: "KODEX 코스닥150", expenseRatio: 0.25, market: "KRX" },
    { ticker: "091160", name: "KODEX 반도체", expenseRatio: 0.45, market: "KRX" },
    { ticker: "279530", name: "KODEX 고배당", expenseRatio: 0.3, market: "KRX" },
    { ticker: "279540", name: "KODEX 최소변동성", expenseRatio: 0.3, market: "KRX" },
  ],
  intlEquity: [
    { ticker: "VOO", name: "Vanguard S&P 500 ETF", expenseRatio: 0.03, market: "US" },
    { ticker: "QQQ", name: "Invesco QQQ Trust (나스닥100)", expenseRatio: 0.2, market: "US" },
    { ticker: "VTI", name: "Vanguard Total Stock Market ETF", expenseRatio: 0.03, market: "US" },
    { ticker: "VEA", name: "Vanguard FTSE Developed Markets ETF", expenseRatio: 0.05, market: "US" },
    { ticker: "VWO", name: "Vanguard FTSE Emerging Markets ETF", expenseRatio: 0.08, market: "US" },
  ],
  domesticBond: [
    { ticker: "152380", name: "KODEX 국고채10년", expenseRatio: 0.05, market: "KRX" },
    { ticker: "114260", name: "KODEX 국고채3년", expenseRatio: 0.05, market: "KRX" },
    { ticker: "214980", name: "KODEX 단기채권PLUS", expenseRatio: 0.15, market: "KRX" },
    { ticker: "273130", name: "KODEX 종합채권(AA-이상)액티브", expenseRatio: 0.1, market: "KRX" },
    { ticker: "430500", name: "KIWOOM 물가채KIS", expenseRatio: 0.18, market: "KRX" },
  ],
  intlBond: [
    { ticker: "IEF", name: "iShares 7-10 Year Treasury Bond ETF", expenseRatio: 0.15, market: "US" },
    { ticker: "TLT", name: "iShares 20+ Year Treasury Bond ETF", expenseRatio: 0.15, market: "US" },
    { ticker: "SHY", name: "iShares 1-3 Year Treasury Bond ETF", expenseRatio: 0.15, market: "US" },
    { ticker: "LQD", name: "iShares iBoxx Investment Grade Corporate Bond ETF", expenseRatio: 0.14, market: "US" },
    { ticker: "EMB", name: "iShares J.P. Morgan USD Emerging Markets Bond ETF", expenseRatio: 0.39, market: "US" },
  ],
  alternative: [
    { ticker: "132030", name: "TIGER 골드선물(H)", expenseRatio: 0.68, market: "KRX" },
    { ticker: "329200", name: "TIGER 리츠부동산인프라", expenseRatio: 0.29, market: "KRX" },
    { ticker: "DBC", name: "Invesco DB Commodity Index Tracking Fund", expenseRatio: 0.85, market: "US" },
    { ticker: "VNQ", name: "Vanguard Real Estate ETF", expenseRatio: 0.13, market: "US" },
    { ticker: "SLV", name: "iShares Silver Trust", expenseRatio: 0.5, market: "US" },
  ],
};

/** ticker → 소속 EtfInfo 조회용 평탄화 맵. */
export const ETF_INFO_BY_TICKER: Record<string, EtfInfo> = Object.fromEntries(
  ASSET_CLASSES.flatMap((assetClass) => ETF_CANDIDATES_BY_CLASS[assetClass].map((etf) => [etf.ticker, etf]))
);

/** ticker → 소속 자산군 조회용 평탄화 맵. */
export const ASSET_CLASS_BY_TICKER: Record<string, AssetClass> = Object.fromEntries(
  ASSET_CLASSES.flatMap((assetClass) =>
    ETF_CANDIDATES_BY_CLASS[assetClass].map((etf) => [etf.ticker, assetClass])
  )
);

export type FactorProfile = {
  /** 지역 노출도 */
  region: string;
  /** 스타일/섹터 성격 (주식: 성장/가치/최소변동성 등, 채권: 듀레이션/신용, 대체자산: 실물 종류) */
  style: string;
};

/**
 * 5.7 분석 리포트의 팩터 노출도(스타일/섹터/지역) 위젯용 정적 분류표.
 * 후보 종목 25개(자산군당 5개)는 고정 유니버스라, 매 요청마다 팩터를
 * 추정하는 대신 각 종목의 특성을 미리 라벨링해두고 보유 비중으로 집계한다.
 */
export const FACTOR_PROFILE_BY_TICKER: Record<string, FactorProfile> = {
  // domesticEquity
  "069500": { region: "국내", style: "대형주(시장대표)" },
  "229200": { region: "국내", style: "성장(코스닥 중소형)" },
  "091160": { region: "국내", style: "성장(반도체 섹터)" },
  "279530": { region: "국내", style: "가치(고배당)" },
  "279540": { region: "국내", style: "최소변동성" },
  // intlEquity
  VOO: { region: "선진국(미국)", style: "대형주(시장대표)" },
  QQQ: { region: "선진국(미국)", style: "성장(기술주)" },
  VTI: { region: "선진국(미국)", style: "대형주(시장전체)" },
  VEA: { region: "선진국(미국 외)", style: "대형주(시장대표)" },
  VWO: { region: "신흥국", style: "대형주(시장대표)" },
  // domesticBond
  "152380": { region: "국내", style: "장기국채" },
  "114260": { region: "국내", style: "중기국채" },
  "214980": { region: "국내", style: "단기채" },
  "273130": { region: "국내", style: "회사채(우량)" },
  "430500": { region: "국내", style: "물가연동채" },
  // intlBond
  IEF: { region: "선진국(미국)", style: "중기국채" },
  TLT: { region: "선진국(미국)", style: "장기국채" },
  SHY: { region: "선진국(미국)", style: "단기국채" },
  LQD: { region: "선진국(미국)", style: "회사채(우량)" },
  EMB: { region: "신흥국", style: "달러표시 국채" },
  // alternative
  "132030": { region: "글로벌", style: "금" },
  "329200": { region: "국내", style: "리츠(부동산)" },
  DBC: { region: "글로벌", style: "원자재" },
  VNQ: { region: "선진국(미국)", style: "리츠(부동산)" },
  SLV: { region: "글로벌", style: "은" },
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
