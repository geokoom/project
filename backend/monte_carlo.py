"""PRD 5.6 몬테카를로 시뮬레이션.

정규분포 가정(모수적, 계산이 간단하지만 금융 수익률의 fat-tail을 과소평가함)과
히스토리컬 부트스트랩(과거 실제 일별 수익률을 복원추출 — 실제 분포의 두꺼운
꼬리와 자산 간 상관관계를 그대로 보존) 두 가지를 모두 제공한다.

경로 500~1,000개를 모두 원본 해상도로 프론트에 내려보내면 페이로드가 너무
커지므로, 시간축은 월 단위로 다운샘플링하고 스파게티 차트에는 그중 일부만
표본으로 추려 보낸다. 중앙값/10·90분위 경로와 말기 자산 분포 통계는 전체
시뮬레이션 결과를 그대로 사용해 계산한다.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from scipy.stats import gaussian_kde

TRADING_DAYS_PER_YEAR = 252
PATH_STEP_DAYS = 21  # 약 1개월 간격으로 다운샘플링
SAMPLE_PATH_COUNT = 40
HISTOGRAM_BINS = 30
KDE_POINTS = 100


def simulate(
    mu: np.ndarray,
    cov: np.ndarray,
    w: np.ndarray,
    years: int,
    n_simulations: int,
    distribution: str,
    initial_amount: float,
    goal_amount: float | None,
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

    # 자산 가치 경로: (n_simulations, n_days+1), 0일차는 초기 투자금
    growth = np.cumprod(1 + daily_returns_sim, axis=1)
    value_paths = initial_amount * np.concatenate(
        [np.ones((n_simulations, 1)), growth], axis=1
    )

    # 시간축 다운샘플링 (월 단위 + 마지막 날 포함)
    step_indices = list(range(0, n_days + 1, PATH_STEP_DAYS))
    if step_indices[-1] != n_days:
        step_indices.append(n_days)
    time_years = [round(i / TRADING_DAYS_PER_YEAR, 3) for i in step_indices]

    downsampled = value_paths[:, step_indices]

    median_path = np.median(downsampled, axis=0)
    p10_path = np.percentile(downsampled, 10, axis=0)
    p90_path = np.percentile(downsampled, 90, axis=0)

    sample_count = min(SAMPLE_PATH_COUNT, n_simulations)
    sample_idx = rng.choice(n_simulations, size=sample_count, replace=False)
    sample_paths = downsampled[sample_idx]

    terminal_values = value_paths[:, -1]

    counts, bin_edges = np.histogram(terminal_values, bins=HISTOGRAM_BINS)

    kde_x = np.linspace(terminal_values.min(), terminal_values.max(), KDE_POINTS)
    try:
        kde = gaussian_kde(terminal_values)
        kde_density = kde(kde_x)
    except Exception:  # noqa: BLE001 - 값이 전부 동일한 등 kde가 실패할 수 있는 극단 케이스
        kde_density = np.zeros_like(kde_x)

    total_returns = terminal_values / initial_amount - 1
    var95 = float(np.percentile(total_returns, 5))
    tail = total_returns[total_returns <= var95]
    cvar95 = float(tail.mean()) if len(tail) > 0 else var95
    prob_loss = float((total_returns < 0).mean())

    goal_achievement_rate = (
        float((terminal_values >= goal_amount).mean()) if goal_amount is not None else None
    )

    return {
        "timeYears": time_years,
        "samplePaths": sample_paths.tolist(),
        "medianPath": median_path.tolist(),
        "p10Path": p10_path.tolist(),
        "p90Path": p90_path.tolist(),
        "histogram": {"binEdges": bin_edges.tolist(), "counts": counts.tolist()},
        "kde": {"x": kde_x.tolist(), "density": kde_density.tolist()},
        "goalAmount": goal_amount,
        "goalAchievementRate": goal_achievement_rate,
        "riskMetrics": {"var95": var95, "cvar95": cvar95, "probLoss": prob_loss},
        "years": years,
        "simulations": n_simulations,
        "distribution": distribution,
        "initialAmount": initial_amount,
    }
