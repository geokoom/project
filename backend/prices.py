"""실시간에 가까운(최근 5~14일치) 시세 조회 계층.

main.py의 /api/prices와, 알림 스케줄러(alerts.py)가 현재 평가금액을
계산할 때 공통으로 쓴다. data_pipeline.py의 장기 히스토리 계층과는
별개로 60초 인메모리 캐시만 쓴다 (모듈 docstring 및 CLAUDE.md 참고).
"""

from __future__ import annotations

import time
from datetime import datetime, timedelta
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel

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
    # yfinance's most recent row is often today's still-in-progress session and
    # comes back with a NaN Close until the market data settles — drop it so we
    # fall back to the last fully-closed day instead of silently returning NaN.
    closes = hist["Close"].dropna() if hist is not None else None
    if closes is None or closes.empty:
        raise HTTPException(status_code=502, detail="Failed to fetch USD/KRW rate")
    rate = float(closes.iloc[-1])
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
    # 같은 이유로(오늘 세션의 NaN Close) 마지막으로 실제 종가가 찍힌 날만 쓴다.
    closes = hist["Close"].dropna() if hist is not None else None
    if closes is None or len(closes) < 2:
        raise HTTPException(status_code=502, detail=f"No US data for {ticker}")

    price = float(closes.iloc[-1])
    prev_close = float(closes.iloc[-2])
    as_of = closes.index[-1].strftime("%Y-%m-%d")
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


def fetch_price(ticker: str) -> PricePoint:
    """KRX 숫자 티커는 pykrx로, 그 외(미국 티커)는 yfinance로 라우팅한다."""
    return fetch_krx_price(ticker) if ticker.isdigit() else fetch_us_price(ticker)
