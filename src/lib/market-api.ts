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
