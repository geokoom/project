import time
from datetime import datetime, timedelta
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="QUANTFOLIO Market Data API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3001", "http://127.0.0.1:3001"],
    allow_methods=["GET"],
    allow_headers=["*"],
)

CACHE_TTL_SECONDS = 60
_cache: dict[str, tuple[float, "PricePoint"]] = {}


class PricePoint(BaseModel):
    ticker: str
    market: Literal["KRX", "US"]
    name: str | None = None
    price: float
    priceKRW: float
    prevClose: float
    changePct: float
    currency: Literal["KRW", "USD"]
    asOf: str


def get_usd_krw_rate() -> float:
    cached = _cache.get("_fx_usdkrw")
    if cached and time.time() - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]  # type: ignore[return-value]

    import yfinance as yf

    hist = yf.Ticker("KRW=X").history(period="5d")
    if hist is None or hist.empty:
        raise HTTPException(status_code=502, detail="Failed to fetch USD/KRW rate")
    rate = float(hist["Close"].iloc[-1])
    _cache["_fx_usdkrw"] = (time.time(), rate)  # type: ignore[assignment]
    return rate


def fetch_krx_price(ticker: str) -> PricePoint:
    cached = _cache.get(ticker)
    if cached and time.time() - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]

    from pykrx import stock

    today = datetime.now()
    start = (today - timedelta(days=14)).strftime("%Y%m%d")
    end = today.strftime("%Y%m%d")
    # get_etf_ohlcv_by_date needs a KRX-authenticated ticker lookup that
    # isn't available anonymously; the general market OHLCV endpoint works
    # for ETF tickers too and doesn't require login.
    df = stock.get_market_ohlcv_by_date(start, end, ticker)
    if df is None or df.empty or len(df) < 2:
        raise HTTPException(status_code=502, detail=f"No KRX data for {ticker}")

    last = df.iloc[-1]
    prev = df.iloc[-2]
    price = float(last["종가"])
    prev_close = float(prev["종가"])
    as_of = df.index[-1].strftime("%Y-%m-%d")

    point = PricePoint(
        ticker=ticker,
        market="KRX",
        price=price,
        priceKRW=price,
        prevClose=prev_close,
        changePct=round((price - prev_close) / prev_close * 100, 2),
        currency="KRW",
        asOf=as_of,
    )
    _cache[ticker] = (time.time(), point)
    return point


def fetch_us_price(ticker: str) -> PricePoint:
    cached = _cache.get(ticker)
    if cached and time.time() - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]

    import yfinance as yf

    hist = yf.Ticker(ticker).history(period="5d")
    if hist is None or hist.empty or len(hist) < 2:
        raise HTTPException(status_code=502, detail=f"No US data for {ticker}")

    price = float(hist["Close"].iloc[-1])
    prev_close = float(hist["Close"].iloc[-2])
    as_of = hist.index[-1].strftime("%Y-%m-%d")
    fx_rate = get_usd_krw_rate()

    point = PricePoint(
        ticker=ticker,
        market="US",
        price=price,
        priceKRW=round(price * fx_rate, 2),
        prevClose=prev_close,
        changePct=round((price - prev_close) / prev_close * 100, 2),
        currency="USD",
        asOf=as_of,
    )
    _cache[ticker] = (time.time(), point)
    return point


@app.get("/api/prices", response_model=list[PricePoint])
def get_prices(tickers: str = Query(..., description="Comma-separated tickers")):
    results: list[PricePoint] = []
    for raw_ticker in tickers.split(","):
        ticker = raw_ticker.strip()
        if not ticker:
            continue
        try:
            if ticker.isdigit():
                results.append(fetch_krx_price(ticker))
            else:
                results.append(fetch_us_price(ticker))
        except HTTPException:
            raise
        except Exception as exc:  # noqa: BLE001 - surface upstream data errors as 502
            raise HTTPException(status_code=502, detail=f"{ticker}: {exc}") from exc
    return results


@app.get("/api/health")
def health():
    return {"status": "ok"}
