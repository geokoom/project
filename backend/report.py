"""PRD 5.7 분석 리포트: 리스크 기여도 분해와 기간별 수익 기여도 분해.

상관관계 히트맵은 portfolio_health.compute_health가 이미 계산하는 Ledoit-Wolf
기반 상관행렬을 그대로 재사용한다(/api/portfolio-health) — 상관관계 계산 로직을
중복 구현하지 않기 위함이다. 이 모듈은 나머지 두 심층 통계만 새로 구현한다.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

import data_pipeline as dp
import optimizer as opt

RETURN_CONTRIBUTION_PERIODS: dict[str, int] = {
    "1m": 30,
    "3m": 91,
    "6m": 182,
    "1y": 365,
}


def compute_risk_contribution(
    tickers: list[str], weight_map: dict[str, float], years: int = 3
) -> dict:
    """오일러 분해로 포트폴리오 분산에 대한 각 자산의 기여도를 구한다.

    w_i * (Σw)_i 의 합은 정확히 포트폴리오 분산과 같으므로(오일러 정리),
    이를 포트폴리오 분산(또는 변동성)으로 나누면 자산별 리스크 기여 비중이 된다.
    optimizer.risk_parity_weights 내부의 risk_contributions와 같은 공식이지만,
    거기서는 리스크패리티 최적해에만 쓰이는 반면 여기서는 사용자의 실제 현재
    비중에 대해 계산한다.
    """
    returns = dp.get_returns_matrix(tickers, years=years)
    if returns.shape[0] < 60:
        raise ValueError("리스크 기여도를 계산하기에 공통 거래일 데이터가 부족합니다.")

    _, cov, resolved = opt.estimate_moments(returns)
    w = np.array([weight_map[t] for t in resolved])

    portfolio_var = float(w @ cov @ w)
    portfolio_vol = float(np.sqrt(portfolio_var))
    marginal = cov @ w
    abs_contribution = w * marginal  # 합 = portfolio_var

    pct_of_variance = abs_contribution / portfolio_var if portfolio_var > 0 else np.zeros_like(w)
    vol_contribution = abs_contribution / portfolio_vol if portfolio_vol > 0 else np.zeros_like(w)

    return {
        "tickers": resolved,
        "weights": w.tolist(),
        "riskContributionPct": pct_of_variance.tolist(),
        "volContribution": vol_contribution.tolist(),
        "portfolioVolatility": portfolio_vol,
        "asOf": returns.index[-1].strftime("%Y-%m-%d"),
    }


def compute_return_contribution(
    tickers: list[str], weight_map: dict[str, float], years: int = 2
) -> dict:
    """구간별(1개월~1년) 수익 기여도 = 현재 비중 x 해당 구간 종목 수익률.

    그 기간 내내 지금 비중을 그대로 유지했다고 가정한 근사치다(과거 시점의
    실제 비중을 추적하지 않으므로 실현 포트폴리오 수익률과 정확히 일치하지는
    않는다). 어떤 자산이 최근 성과를 이끌었는지 보여주는 용도로는 충분하다.
    """
    prices = dp.get_price_matrix(tickers, years=years)
    if prices.shape[0] < 30:
        raise ValueError("수익 기여도를 계산하기에 공통 거래일 데이터가 부족합니다.")

    resolved = list(prices.columns)
    w = np.array([weight_map[t] for t in resolved])
    last_date = prices.index[-1]

    periods: dict[str, dict] = {}
    for key, days in RETURN_CONTRIBUTION_PERIODS.items():
        cutoff = last_date - pd.Timedelta(days=days)
        window = prices[prices.index >= cutoff]
        if window.shape[0] < 2:
            continue
        asset_return = (window.iloc[-1] / window.iloc[0] - 1).values
        contribution = w * asset_return
        periods[key] = {
            "tickers": resolved,
            "assetReturn": asset_return.tolist(),
            "contribution": contribution.tolist(),
            "portfolioReturn": float(contribution.sum()),
            "startDate": window.index[0].strftime("%Y-%m-%d"),
        }

    return {"periods": periods, "asOf": last_date.strftime("%Y-%m-%d")}
