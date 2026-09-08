const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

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
  weights: Record<string, number>;
  expectedReturn: number;
  expectedVolatility: number;
  sharpeRatio: number;
  lookbackYears: number;
  tradingDays: number;
  asOf: string;
};

export async function fetchOptimize(params: {
  tickers: string[];
  method: OptimizeMethod;
  riskAversion: number;
  years: number;
}): Promise<OptimizeResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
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
  tickers: string[];
  years: number;
  points?: number;
}): Promise<FrontierResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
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
// 시나리오 분석
// ---------------------------------------------------------------------------

export type StressPreset = "covid2020" | "ratehike2022";

export type StressTestResult = {
  label: string;
  start: string;
  end: string;
  cumulativeReturn: number;
  maxDrawdown: number;
  worstDay: number;
  perAssetReturn: Record<string, number>;
  correlation: Record<string, Record<string, number>>;
  tradingDays: number;
  dates: string[];
  portfolioIndex: number[];
};

export async function fetchStressTest(params: {
  tickers: string[];
  weights: Record<string, number>;
  preset: StressPreset;
}): Promise<StressTestResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
    weights: weightsQuery(params.tickers, params.weights),
    preset: params.preset,
  });
  return getJson(`/api/scenario/stress-test?${query.toString()}`);
}

export type MonteCarloDistribution = "normal" | "bootstrap";

export type MonteCarloResult = {
  percentiles: Record<string, number>;
  probPositive: number;
  meanReturn: number;
  worstCase: number;
  bestCase: number;
  distribution: MonteCarloDistribution;
  years: number;
  simulations: number;
};

export async function fetchMonteCarlo(params: {
  tickers: string[];
  weights: Record<string, number>;
  years: number;
  simulations: number;
  distribution: MonteCarloDistribution;
  lookbackYears: number;
}): Promise<MonteCarloResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
    weights: weightsQuery(params.tickers, params.weights),
    years: String(params.years),
    simulations: String(params.simulations),
    distribution: params.distribution,
    lookbackYears: String(params.lookbackYears),
  });
  return getJson(`/api/scenario/monte-carlo?${query.toString()}`);
}

export type MomentsResult = {
  tickers: string[];
  expectedReturns: Record<string, number>;
  volatilities: Record<string, number>;
  correlation: Record<string, Record<string, number>>;
  lookbackYears: number;
};

export async function fetchMoments(params: {
  tickers: string[];
  years: number;
}): Promise<MomentsResult> {
  const query = new URLSearchParams({
    tickers: params.tickers.join(","),
    years: String(params.years),
  });
  return getJson(`/api/moments?${query.toString()}`);
}
