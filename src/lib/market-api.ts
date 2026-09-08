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

export async function fetchPrices(tickers: string[]): Promise<PricePoint[]> {
  const url = `${API_BASE_URL}/api/prices?tickers=${encodeURIComponent(tickers.join(","))}`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail ?? `시세를 불러오지 못했습니다 (${res.status})`);
  }
  return res.json();
}
