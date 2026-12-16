"""히스토리컬 시세 파이프라인.

main.py의 실시간 조회 계층(최근 며칠치)과 분리된, 최적화·백테스트·시나리오
분석에 필요한 장기 일별 시계열 전용 계층이다. 매 요청마다 pykrx/yfinance를
호출하면 느리고 rate-limit 위험도 있어서, 로컬 pickle 파일에 캐시하고
하루 이상 지났을 때만 다시 받아온다.

PRD 원안은 이 배치 계층을 PostgreSQL(Supabase)에 적재하는 것을 전제하지만,
로컬 개발 환경에는 Postgres가 없어 우선 파일 캐시로 같은 역할(실시간 계층과
배치 계층의 분리)을 하도록 구현했다. 저장소만 교체하면 되도록 이 모듈 밖에서는
캐시 구현 방식을 알 필요가 없게 함수 인터페이스를 유지한다.
"""

from __future__ import annotations

import os
import tempfile
import time
import uuid
from datetime import datetime, timedelta
from pathlib import Path

import pandas as pd

# Vercel은 배포된 코드 폴더가 읽기 전용이라 임시 폴더에만 쓸 수 있다.
CACHE_DIR = (
    Path(tempfile.gettempdir()) / "data_cache"
    if os.environ.get("VERCEL")
    else Path(__file__).parent / "data_cache"
)
CACHE_DIR.mkdir(exist_ok=True)
CACHE_MAX_AGE_SECONDS = 24 * 60 * 60  # 하루


def _cache_path(ticker: str) -> Path:
    safe_name = ticker.replace("=", "_")
    return CACHE_DIR / f"{safe_name}.pkl"


def _is_cache_fresh(path: Path) -> bool:
    if not path.exists():
        return False
    age = time.time() - path.stat().st_mtime
    return age < CACHE_MAX_AGE_SECONDS


def _write_cache_atomic(df: pd.DataFrame, path: Path) -> None:
    """동시 요청이 같은 캐시 파일을 동시에 새로고침해도 깨지지 않도록,
    임시 파일에 다 쓴 뒤 원자적으로 rename한다(중간에 겹쳐 쓰여 파일이
    손상되는 것을 막는다)."""
    tmp_path = path.with_name(f"{path.stem}.{uuid.uuid4().hex}.tmp")
    df.to_pickle(tmp_path)
    os.replace(tmp_path, path)


def _fetch_krx_history(ticker: str, start: str, end: str) -> pd.Series:
    from pykrx import stock

    df = stock.get_market_ohlcv_by_date(start, end, ticker)
    if df is None or df.empty:
        raise ValueError(f"No KRX history for {ticker}")
    series = df["종가"].astype(float)
    series.index = pd.to_datetime(series.index)
    series.name = "close_local"
    return series


def _fetch_us_history(ticker: str, years: int) -> pd.Series:
    import yfinance as yf

    hist = yf.Ticker(ticker).history(period=f"{years + 1}y")
    if hist is None or hist.empty:
        raise ValueError(f"No US history for {ticker}")
    series = hist["Close"].astype(float)
    series.index = pd.to_datetime(series.index.date)
    series.name = "close_local"
    return series


def _fetch_usdkrw_history(years: int) -> pd.Series:
    import yfinance as yf

    hist = yf.Ticker("KRW=X").history(period=f"{years + 1}y")
    series = hist["Close"].astype(float)
    series.index = pd.to_datetime(series.index.date)
    series.name = "fx"
    return series


def get_historical_prices(ticker: str, years: int = 5) -> pd.Series:
    """일별 종가(KRW 환산) 시계열을 반환한다. 로컬 캐시를 우선 사용한다."""
    path = _cache_path(ticker)

    if _is_cache_fresh(path):
        df = pd.read_pickle(path)
        series = df.set_index("date")["close_krw"]
        series.index = pd.to_datetime(series.index)
        return series[series.index >= _lookback_start(years)]

    is_krx = ticker.isdigit()
    end = datetime.now().strftime("%Y%m%d")
    start = (datetime.now() - timedelta(days=365 * years + 30)).strftime("%Y%m%d")

    if is_krx:
        local_prices = _fetch_krx_history(ticker, start, end)
        close_krw = local_prices
    else:
        local_prices = _fetch_us_history(ticker, years)
        fx = _fetch_usdkrw_history(years)
        fx = fx.reindex(local_prices.index).ffill()
        close_krw = local_prices * fx

    out = pd.DataFrame({"date": local_prices.index, "close_local": local_prices.values, "close_krw": close_krw.values})
    _write_cache_atomic(out, path)

    series = out.set_index("date")["close_krw"]
    return series[series.index >= _lookback_start(years)]


def _lookback_start(years: int) -> pd.Timestamp:
    return pd.Timestamp(datetime.now() - timedelta(days=365 * years))


def get_returns_matrix(tickers: list[str], years: int = 3) -> pd.DataFrame:
    """여러 티커의 공통 거래일 기준 일별 수익률 행렬을 반환한다."""
    price_series = {}
    for ticker in tickers:
        price_series[ticker] = get_historical_prices(ticker, years=years)

    price_df = pd.DataFrame(price_series).dropna(how="any")
    returns = price_df.pct_change().dropna(how="any")
    return returns


def get_price_matrix(tickers: list[str], years: int = 3) -> pd.DataFrame:
    """여러 티커의 공통 거래일 기준 종가(KRW) 행렬을 반환한다."""
    price_series = {ticker: get_historical_prices(ticker, years=years) for ticker in tickers}
    return pd.DataFrame(price_series).dropna(how="any")
