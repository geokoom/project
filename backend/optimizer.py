"""평균-분산 / 최소분산 / 리스크패리티 포트폴리오 최적화.

PRD 5.2 보완 방향(보완 문서 §2)에 따라 두 가지를 명시적으로 반영한다.
1) 공분산 행렬의 추정오차 민감도를 낮추기 위해 표본공분산 대신
   Ledoit-Wolf shrinkage 공분산을 사용한다.
2) 평균-분산 최적화는 온보딩에서 산출한 위험회피계수 λ를 그대로
   목적함수 `max( E[R] - (λ/2)·Var(R) )` 에 대입한다 (보완 문서 §1).

종목 하나에 몰아주는 코너 솔루션을 막기 위해 자산군당 비중을 3%~60%
범위로 제한하는 long-only 제약을 둔다: 하한(3%)은 기대수익률이 낮은
채권류가 완전히 배제되는 것을 막는 최소 분산 유지 장치이고, 상한(60%)은
단일 자산 쏠림을 막는다. 둘 다 실무에서 흔히 쓰는 포지션 한도 방식이다.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from scipy.optimize import minimize
from sklearn.covariance import LedoitWolf

import data_pipeline as dp

TRADING_DAYS_PER_YEAR = 252
MAX_WEIGHT = 0.6
MIN_WEIGHT = 0.03


def build_class_returns(class_tickers: dict[str, list[str]], years: int = 3) -> pd.DataFrame:
    """자산군별 후보 종목들의 동일가중 평균 수익률로 '자산군 수익률' 시계열을 만든다.

    자산군 비중은 종목 하나가 아니라 후보 5종목에 균등분산해서 담기로 했으므로,
    최적화(평균분산/최소분산/리스크패리티)도 임의로 고른 대표 종목 하나가 아니라
    이 균등분산 전략의 실제 수익률 특성을 반영해야 한다. 각 자산군의 후보
    종목들을 동일가중 평균해 '자산군 수익률'을 만들고, 그 결과를 기존
    estimate_moments에 그대로 넣는다.
    """
    class_series = {}
    for class_name, tickers in class_tickers.items():
        returns = dp.get_returns_matrix(tickers, years=years)
        class_series[class_name] = returns.mean(axis=1)
    return pd.DataFrame(class_series).dropna(how="any")


def estimate_moments(returns: pd.DataFrame) -> tuple[np.ndarray, np.ndarray, list[str]]:
    """일별 수익률로부터 연환산 기대수익률 벡터와 (Ledoit-Wolf) 공분산 행렬을 추정한다."""
    tickers = list(returns.columns)
    lw = LedoitWolf().fit(returns.values)
    cov_annual = lw.covariance_ * TRADING_DAYS_PER_YEAR
    mu_annual = returns.mean().values * TRADING_DAYS_PER_YEAR
    return mu_annual, cov_annual, tickers


def _bounds(n: int) -> list[tuple[float, float]]:
    return [(MIN_WEIGHT, MAX_WEIGHT)] * n


def _sum_to_one_constraint():
    return {"type": "eq", "fun": lambda w: np.sum(w) - 1.0}


def _equal_start(n: int) -> np.ndarray:
    return np.full(n, 1.0 / n)


def mean_variance_weights(mu: np.ndarray, cov: np.ndarray, risk_aversion: float) -> np.ndarray:
    """max( mu'w - (lambda/2) w'Σw )  ==  min( (lambda/2) w'Σw - mu'w )"""
    n = len(mu)

    def objective(w):
        return 0.5 * risk_aversion * w @ cov @ w - mu @ w

    result = minimize(
        objective,
        _equal_start(n),
        method="SLSQP",
        bounds=_bounds(n),
        constraints=[_sum_to_one_constraint()],
    )
    return result.x


def min_variance_weights(cov: np.ndarray) -> np.ndarray:
    n = cov.shape[0]

    def objective(w):
        return w @ cov @ w

    result = minimize(
        objective,
        _equal_start(n),
        method="SLSQP",
        bounds=_bounds(n),
        constraints=[_sum_to_one_constraint()],
    )
    return result.x


def risk_parity_weights(cov: np.ndarray) -> np.ndarray:
    """각 자산의 위험기여도(risk contribution)가 균등해지는 비중을 찾는다."""
    n = cov.shape[0]

    def risk_contributions(w):
        portfolio_var = w @ cov @ w
        marginal = cov @ w
        return w * marginal / np.sqrt(portfolio_var)

    def objective(w):
        rc = risk_contributions(w)
        avg = np.mean(rc)
        return np.sum((rc - avg) ** 2)

    result = minimize(
        objective,
        _equal_start(n),
        method="SLSQP",
        bounds=_bounds(n),
        constraints=[_sum_to_one_constraint()],
    )
    return result.x


def portfolio_performance(w: np.ndarray, mu: np.ndarray, cov: np.ndarray) -> tuple[float, float]:
    expected_return = float(mu @ w)
    expected_vol = float(np.sqrt(w @ cov @ w))
    return expected_return, expected_vol


def efficient_frontier(mu: np.ndarray, cov: np.ndarray, n_points: int = 20) -> list[dict]:
    """목표수익률을 min~max로 스윕하며 각 지점에서 최소분산 배분을 구해 프론티어를 그린다."""
    n = len(mu)
    target_returns = np.linspace(mu.min(), mu.max(), n_points)
    points = []
    for target in target_returns:

        def objective(w):
            return w @ cov @ w

        constraints = [
            _sum_to_one_constraint(),
            {"type": "eq", "fun": lambda w, t=target: mu @ w - t},
        ]
        result = minimize(
            objective,
            _equal_start(n),
            method="SLSQP",
            bounds=_bounds(n),
            constraints=constraints,
        )
        if result.success:
            ret, vol = portfolio_performance(result.x, mu, cov)
            points.append({"expectedReturn": ret, "expectedVolatility": vol})
    return points
