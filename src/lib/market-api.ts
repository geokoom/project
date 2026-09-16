import { ASSET_CLASSES, type AllocationWeights, type AssetClass } from "@/lib/recommendation";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

function classTickersQuery(classTickers: Record<AssetClass, string[]>): Record<string, string> {
  return Object.fromEntries(
    ASSET_CLASSES.map((assetClass) => [assetClass, classTickers[assetClass].join(",")])
  );
}

export type PricePoint = {
  ticker: string;
  market: "KRX" | "US";
  price: number;
  priceKRW: number;
  prevClose: number;
  changePct: number;
  currency: "KRW" | "USD";
  asOf: string;
};

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail ?? `요청이 실패했습니다 (${res.status})`);
  }
  return res.json();
}

export async function fetchPrices(tickers: string[]): Promise<PricePoint[]> {
  return getJson(`/api/prices?tickers=${encodeURIComponent(tickers.join(","))}`);
}

export type OptimizeMethod = "meanVariance" | "minVariance" | "riskParity";

export type OptimizeResult = {
  weights: AllocationWeights;
  expectedReturn: number;
  expectedVolatility: number;
  sharpeRatio: number;
  lookbackYears: number;
  tradingDays: number;
  asOf: string;
};

export async function fetchOptimize(params: {
  classTickers: Record<AssetClass, string[]>;
  method: OptimizeMethod;
  riskAversion: number;
  years: number;
}): Promise<OptimizeResult> {
  const query = new URLSearchParams({
    ...classTickersQuery(params.classTickers),
    method: params.method,
    riskAversion: String(params.riskAversion),
    years: String(params.years),
  });
  return getJson(`/api/optimize?${query.toString()}`);
}

export type FrontierPoint = { expectedReturn: number; expectedVolatility: number };

export type FrontierResult = {
  points: FrontierPoint[];
  lookbackYears: number;
  tradingDays: number;
};

export async function fetchEfficientFrontier(params: {
  classTickers: Record<AssetClass, string[]>;
  years: number;
  points?: number;
}): Promise<FrontierResult> {
  const query = new URLSearchParams({
    ...classTickersQuery(params.classTickers),
    years: String(params.years),
    points: String(params.points ?? 20),
  });
  return getJson(`/api/efficient-frontier?${query.toString()}`);
}

// ---------------------------------------------------------------------------
// 백테스트
// ---------------------------------------------------------------------------

export type RebalanceFrequency = "none" | "quarterly" | "semiannual" | "annual";
export type BenchmarkKey = "kospi" | "sp500";

export type BacktestMetrics = {
  totalReturn: number;
  cagr: number;
  mdd: number;
  volatility: number;
  sharpeRatio: number;
  sortinoRatio: number;
  var95: number;
  cvar95: number;
  winRate: number;
};

export type BacktestSeriesPoint = { date: string; portfolio: number; benchmark: number };
export type RollingSharpePoint = { date: string; value: number };

export type BacktestResult = {
  series: BacktestSeriesPoint[];
  rollingSharpe: RollingSharpePoint[];
  portfolioMetrics: BacktestMetrics;
  benchmarkMetrics: BacktestMetrics;
  lookbackYears: number;
  rebalanceFrequency: RebalanceFrequency;
  benchmark: BenchmarkKey;
};

function weightsQuery(tickers: string[], weights: Record<string, number>) {
  return tickers.map((t) => weights[t]).join(",");
}

export async function fetchBacktest(params: {
  tickers: string[];
  weights: Record<string, number>;
  years: number;
  rebalanceFreq: RebalanceFrequency;
  benchmark: BenchmarkKey;
}): Promise<BacktestResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
    weights: weightsQuery(params.tickers, params.weights),
    years: String(params.years),
    rebalanceFreq: params.rebalanceFreq,
    benchmark: params.benchmark,
  });
  return getJson(`/api/backtest?${query.toString()}`);
}

export type FrequencyCompareRow = {
  frequency: RebalanceFrequency;
  cagr: number;
  mdd: number;
  sharpeRatio: number;
  volatility: number;
};

export async function fetchRebalanceComparison(params: {
  tickers: string[];
  weights: Record<string, number>;
  years: number;
}): Promise<FrequencyCompareRow[]> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
    weights: weightsQuery(params.tickers, params.weights),
    years: String(params.years),
  });
  return getJson(`/api/backtest/rebalance-comparison?${query.toString()}`);
}

// ---------------------------------------------------------------------------
// 몬테카를로 시뮬레이션
// ---------------------------------------------------------------------------

export type MonteCarloDistribution = "normal" | "bootstrap";

export type MonteCarloRiskMetrics = { var95: number; cvar95: number; probLoss: number };
export type MonteCarloHistogram = { binEdges: number[]; counts: number[] };
export type MonteCarloKde = { x: number[]; density: number[] };

export type MonteCarloResult = {
  timeYears: number[];
  samplePaths: number[][];
  medianPath: number[];
  p10Path: number[];
  p90Path: number[];
  histogram: MonteCarloHistogram;
  kde: MonteCarloKde;
  goalAmount: number | null;
  goalAchievementRate: number | null;
  riskMetrics: MonteCarloRiskMetrics;
  years: number;
  simulations: number;
  distribution: MonteCarloDistribution;
  initialAmount: number;
};

export async function fetchMonteCarlo(params: {
  tickers: string[];
  weights: Record<string, number>;
  initialAmount: number;
  years: number;
  simulations: number;
  distribution: MonteCarloDistribution;
  lookbackYears: number;
  goalAmount?: number;
}): Promise<MonteCarloResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
    weights: weightsQuery(params.tickers, params.weights),
    initialAmount: String(params.initialAmount),
    years: String(params.years),
    simulations: String(params.simulations),
    distribution: params.distribution,
    lookbackYears: String(params.lookbackYears),
  });
  if (params.goalAmount) query.set("goalAmount", String(params.goalAmount));
  return getJson(`/api/monte-carlo?${query.toString()}`);
}

// ---------------------------------------------------------------------------
// 포트폴리오 건강도 (상관관계 기반)
// ---------------------------------------------------------------------------

export type PortfolioHealthAsset = {
  ticker: string;
  weight: number;
  annualizedVol: number;
  recentVol: number;
  volRatio: number;
  isElevated: boolean;
};

export type PortfolioHealthResult = {
  tickers: string[];
  correlationMatrix: number[][];
  assets: PortfolioHealthAsset[];
  healthScore: number;
  suggestedWeights: Record<string, number> | null;
  lookbackYears: number;
  recentWindowDays: number;
  asOf: string;
};

export async function fetchPortfolioHealth(params: {
  tickers: string[];
  weights: Record<string, number>;
  years?: number;
  recentWindowDays?: number;
}): Promise<PortfolioHealthResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
    weights: weightsQuery(params.tickers, params.weights),
    years: String(params.years ?? 3),
    recentWindowDays: String(params.recentWindowDays ?? 20),
  });
  return getJson(`/api/portfolio-health?${query.toString()}`);
}

// ---------------------------------------------------------------------------
// 분석 리포트 (리스크 기여도 / 기간별 수익 기여도 분해)
// ---------------------------------------------------------------------------

export type RiskContributionAsset = {
  ticker: string;
  weight: number;
  riskContributionPct: number;
  volContributionPct: number;
};

export type RiskContributionResult = {
  assets: RiskContributionAsset[];
  portfolioVolatility: number;
  lookbackYears: number;
  asOf: string;
};

export async function fetchRiskContribution(params: {
  tickers: string[];
  weights: Record<string, number>;
  years?: number;
}): Promise<RiskContributionResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
    weights: weightsQuery(params.tickers, params.weights),
    years: String(params.years ?? 3),
  });
  return getJson(`/api/report/risk-contribution?${query.toString()}`);
}

export type ReturnContributionPeriodKey = "1m" | "3m" | "6m" | "1y";

export type ReturnContributionAsset = {
  ticker: string;
  assetReturn: number;
  contribution: number;
};

export type ReturnContributionPeriod = {
  period: ReturnContributionPeriodKey;
  startDate: string;
  portfolioReturn: number;
  assets: ReturnContributionAsset[];
};

export type ReturnContributionResult = {
  periods: ReturnContributionPeriod[];
  asOf: string;
};

export async function fetchReturnContribution(params: {
  tickers: string[];
  weights: Record<string, number>;
  years?: number;
}): Promise<ReturnContributionResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
    weights: weightsQuery(params.tickers, params.weights),
    years: String(params.years ?? 2),
  });
  return getJson(`/api/report/return-contribution?${query.toString()}`);
}

