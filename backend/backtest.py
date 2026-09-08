"""PRD 5.5 백테스트 + 보완 문서 §4(소르티노, VaR/CVaR, 롤링 샤프, 리밸런싱 주기 비교).

기간 편향(§4의 "특정 기간만 쓰면 상승장 편향" 경고)에 대한 조치로, 이 모듈은
lookback 기간을 그대로 노출하고 프론트에서 사용자가 직접 기간을 바꿔볼 수 있게
한다 — 특정 "올바른" 구간을 대신 골라주지 않는다.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

import data_pipeline as dp

TRADING_DAYS_PER_YEAR = 252
RISK_FREE_RATE = 0.03
ROLLING_WINDOW = 60

REBALANCE_FREQ_DAYS: dict[str, int | None] = {
    "none": None,
    "quarterly": 63,
    "semiannual": 126,
    "annual": 252,
}

BENCHMARK_TICKERS = {"kospi": "^KS11", "sp500": "^GSPC"}


def fetch_benchmark_prices(benchmark: str, years: int) -> pd.Series:
    import yfinance as yf

    ticker = BENCHMARK_TICKERS[benchmark]
    hist = yf.Ticker(ticker).history(period=f"{years + 1}y")
    series = hist["Close"].astype(float)
    series.index = pd.to_datetime(series.index.date)
    return series


def simulate_portfolio_index(
    price_df: pd.DataFrame, weights: dict[str, float], rebalance_freq: str
) -> pd.Series:
    """weights는 합이 1인 비중. 리밸런싱 주기마다 목표 비중으로 재분배하며
    일별 포트폴리오 인덱스(시작=1.0)를 계산한다."""
    tickers = list(weights.keys())
    returns = price_df[tickers].pct_change().fillna(0.0)
    w = np.array([weights[t] for t in tickers])

    freq_days = REBALANCE_FREQ_DAYS[rebalance_freq]
    asset_values = w.astype(float).copy()
    index_values = [1.0]

    for i in range(1, len(returns)):
        asset_values = asset_values * (1 + returns.iloc[i].values)
        total = float(asset_values.sum())
        index_values.append(total)
        if freq_days and i % freq_days == 0:
            asset_values = total * w

    return pd.Series(index_values, index=returns.index)


def compute_metrics(index_series: pd.Series) -> dict:
    daily_returns = index_series.pct_change().dropna()
    if len(daily_returns) < 5:
        raise ValueError("백테스트 구간에 데이터가 부족합니다.")

    years = len(daily_returns) / TRADING_DAYS_PER_YEAR
    total_return = float(index_series.iloc[-1] / index_series.iloc[0] - 1)
    cagr = (
        float((index_series.iloc[-1] / index_series.iloc[0]) ** (1 / years) - 1)
        if years > 0
        else 0.0
    )

    running_max = index_series.cummax()
    drawdown = index_series / running_max - 1
    mdd = float(drawdown.min())

    vol = float(daily_returns.std() * np.sqrt(TRADING_DAYS_PER_YEAR))
    annual_return = float(daily_returns.mean() * TRADING_DAYS_PER_YEAR)
    sharpe = (annual_return - RISK_FREE_RATE) / vol if vol > 0 else 0.0

    downside = daily_returns[daily_returns < 0]
    downside_vol = (
        float(downside.std() * np.sqrt(TRADING_DAYS_PER_YEAR)) if len(downside) > 1 else 0.0
    )
    sortino = (annual_return - RISK_FREE_RATE) / downside_vol if downside_vol > 0 else 0.0

    var95 = float(np.percentile(daily_returns, 5))
    tail = daily_returns[daily_returns <= var95]
    cvar95 = float(tail.mean()) if len(tail) > 0 else var95

    win_rate = float((daily_returns > 0).mean())

    rolling_sharpe = (
        (daily_returns.rolling(ROLLING_WINDOW).mean() * TRADING_DAYS_PER_YEAR - RISK_FREE_RATE)
        / (daily_returns.rolling(ROLLING_WINDOW).std() * np.sqrt(TRADING_DAYS_PER_YEAR))
    ).dropna()

    return {
        "totalReturn": total_return,
        "cagr": cagr,
        "mdd": mdd,
        "volatility": vol,
        "sharpeRatio": sharpe,
        "sortinoRatio": sortino,
        "var95": var95,
        "cvar95": cvar95,
        "winRate": win_rate,
        "rollingSharpe": rolling_sharpe,
    }


def run_backtest(
    tickers: list[str],
    weights: dict[str, float],
    years: int,
    rebalance_freq: str,
    benchmark: str,
) -> dict:
    price_df = dp.get_price_matrix(tickers, years=years)
    if price_df.shape[0] < 60:
        raise ValueError("백테스트에 필요한 공통 거래일 데이터가 부족합니다.")

    portfolio_index = simulate_portfolio_index(price_df, weights, rebalance_freq)
    portfolio_metrics = compute_metrics(portfolio_index)

    benchmark_prices = fetch_benchmark_prices(benchmark, years)
    benchmark_prices = benchmark_prices.reindex(portfolio_index.index).ffill().bfill()
    benchmark_index = benchmark_prices / benchmark_prices.iloc[0]
    benchmark_metrics = compute_metrics(benchmark_index)

    return {
        "portfolioIndex": portfolio_index,
        "benchmarkIndex": benchmark_index,
        "portfolioMetrics": portfolio_metrics,
        "benchmarkMetrics": benchmark_metrics,
    }


def compare_rebalance_frequencies(
    tickers: list[str], weights: dict[str, float], years: int
) -> dict[str, dict]:
    price_df = dp.get_price_matrix(tickers, years=years)
    if price_df.shape[0] < 60:
        raise ValueError("비교에 필요한 공통 거래일 데이터가 부족합니다.")
    results = {}
    for freq in REBALANCE_FREQ_DAYS:
        index_series = simulate_portfolio_index(price_df, weights, freq)
        results[freq] = compute_metrics(index_series)
    return results
