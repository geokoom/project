"""PRD 5.6 시나리오 분석 + 보완 문서 §5(분포 가정 명시, 위기 시 상관관계 붕괴).

스트레스 테스트 프리셋은 실제로 조회 가능한 과거 구간만 제공한다. 이 데이터
소스는 2011년 이전 KRX 데이터를 지원하지 않아 2008년 금융위기 프리셋은 뺐다 —
이 자체가 보완 문서 §4가 지적한 "기간 편향" 문제를 그대로 보여주는 사례라
숨기지 않고 명시한다.

몬테카를로는 두 가지 분포 가정을 모두 제공한다: 정규분포(모수적, 계산이
간단하지만 금융 수익률의 fat-tail을 과소평가함)와 히스토리컬 부트스트랩
(과거 실제 일별 수익률을 복원추출 — 실제 분포의 두꺼운 꼬리와 자산 간
상관관계를 그대로 보존한다는 장점이 있다).
"""

from __future__ import annotations

import numpy as np
import pandas as pd

STRESS_PRESETS: dict[str, dict[str, str]] = {
    "covid2020": {"label": "2020 코로나 쇼크", "start": "2020-02-01", "end": "2020-04-30"},
    "ratehike2022": {"label": "2022 금리인상기", "start": "2022-01-01", "end": "2022-10-31"},
}


def _fetch_window_prices(ticker: str, start: str, end: str) -> pd.Series:
    if ticker.isdigit():
        from pykrx import stock

        df = stock.get_market_ohlcv_by_date(start.replace("-", ""), end.replace("-", ""), ticker)
        series = df["종가"].astype(float)
        series.index = pd.to_datetime(series.index)
        return series

    import yfinance as yf

    hist = yf.Ticker(ticker).history(start=start, end=end)
    series = hist["Close"].astype(float)
    series.index = pd.to_datetime(series.index.date)
    return series


def run_stress_test(tickers: list[str], weights: dict[str, float], preset_key: str) -> dict:
    preset = STRESS_PRESETS[preset_key]
    price_series = {t: _fetch_window_prices(t, preset["start"], preset["end"]) for t in tickers}
    price_df = pd.DataFrame(price_series).dropna(how="any")
    if price_df.shape[0] < 5:
        raise ValueError(f"{preset['label']} 구간의 데이터가 부족합니다.")

    returns = price_df.pct_change().dropna(how="any")
    w = np.array([weights[t] for t in tickers])
    portfolio_returns = returns[tickers].values @ w
    portfolio_index = np.concatenate([[1.0], np.cumprod(1 + portfolio_returns)])

    cumulative_return = float(portfolio_index[-1] - 1)
    running_max = np.maximum.accumulate(portfolio_index)
    mdd = float((portfolio_index / running_max - 1).min())
    worst_day = float(portfolio_returns.min()) if len(portfolio_returns) else 0.0

    per_asset_return = {
        t: float(price_df[t].iloc[-1] / price_df[t].iloc[0] - 1) for t in tickers
    }

    # 위기 시 상관관계 붕괴 확인: 평상시엔 낮았을 자산군 간 상관계수가
    # 스트레스 구간에서 얼마나 높아지는지 함께 보여준다.
    correlation = returns[tickers].corr().round(3).to_dict()

    return {
        "label": preset["label"],
        "start": preset["start"],
        "end": preset["end"],
        "cumulativeReturn": cumulative_return,
        "maxDrawdown": mdd,
        "worstDay": worst_day,
        "perAssetReturn": per_asset_return,
        "correlation": correlation,
        "tradingDays": int(price_df.shape[0]),
        "dates": [d.strftime("%Y-%m-%d") for d in returns.index],
        "portfolioIndex": portfolio_index[1:].tolist(),
    }


TRADING_DAYS_PER_YEAR = 252


def run_monte_carlo(
    mu: np.ndarray,
    cov: np.ndarray,
    w: np.ndarray,
    years: int,
    n_simulations: int,
    distribution: str,
    historical_returns: pd.DataFrame | None = None,
) -> dict:
    n_days = years * TRADING_DAYS_PER_YEAR
    portfolio_mu_annual = float(mu @ w)
    portfolio_vol_annual = float(np.sqrt(w @ cov @ w))

    rng = np.random.default_rng()

    if distribution == "normal":
        daily_mu = portfolio_mu_annual / TRADING_DAYS_PER_YEAR
        daily_vol = portfolio_vol_annual / np.sqrt(TRADING_DAYS_PER_YEAR)
        daily_returns_sim = rng.normal(daily_mu, daily_vol, size=(n_simulations, n_days))
    else:
        if historical_returns is None:
            raise ValueError("bootstrap 방식에는 과거 수익률 데이터가 필요합니다.")
        portfolio_hist_returns = historical_returns.values @ w
        idx = rng.integers(0, len(portfolio_hist_returns), size=(n_simulations, n_days))
        daily_returns_sim = portfolio_hist_returns[idx]

    cumulative = np.prod(1 + daily_returns_sim, axis=1) - 1

    percentiles = {
        str(p): float(np.percentile(cumulative, p)) for p in (5, 25, 50, 75, 95)
    }

    return {
        "percentiles": percentiles,
        "probPositive": float((cumulative > 0).mean()),
        "meanReturn": float(cumulative.mean()),
        "worstCase": float(cumulative.min()),
        "bestCase": float(cumulative.max()),
        "distribution": distribution,
        "years": years,
        "simulations": n_simulations,
    }
