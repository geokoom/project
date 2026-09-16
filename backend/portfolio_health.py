"""리밸런싱 화면의 '포트폴리오 건강도'와 1-Click 저상관 리밸런싱 제안.

건강도 점수는 optimizer.estimate_moments와 같은 Ledoit-Wolf 공분산에서 뽑은
상관행렬을, 사용자의 현재 보유 비중으로 가중평균한 값이다(자산군 쌍의
상관계수가 낮을수록 분산 효과가 크므로 건강도가 높다고 본다).

변동성 급등 여부는 같은 lookback 구간의 전체 표준편차(baseline)와 최근
`recentWindowDays` 영업일만의 표준편차(recent)를 비교해 recent/baseline
비율이 임계치를 넘는지로 판단한다. 급등한 자산이 있으면, 나머지 보유
자산 중 그 자산과 상관계수가 낮은 자산군 쪽으로 비중을 옮기는 제안을
만든다 — optimizer.py와 동일한 3%~60% long-only 비중 한도를 적용한다.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

import data_pipeline as dp
import optimizer as opt

MIN_WEIGHT = opt.MIN_WEIGHT
MAX_WEIGHT = opt.MAX_WEIGHT
ELEVATED_VOL_RATIO = 1.25


def _cov_to_corr(cov: np.ndarray) -> np.ndarray:
    std = np.sqrt(np.diag(cov))
    outer = np.outer(std, std)
    outer[outer == 0] = np.finfo(float).eps
    corr = cov / outer
    return np.clip(corr, -1.0, 1.0)


def compute_health(
    tickers: list[str], years: int = 3, recent_window_days: int = 20
) -> dict:
    returns = dp.get_returns_matrix(tickers, years=years)
    if returns.shape[0] < max(60, recent_window_days):
        raise ValueError("건강도를 계산하기에 공통 거래일 데이터가 부족합니다.")

    mu, cov, resolved_tickers = opt.estimate_moments(returns)
    corr = _cov_to_corr(cov)
    baseline_vol = np.sqrt(np.diag(cov))

    recent = returns[resolved_tickers].tail(recent_window_days)
    recent_vol = recent.std(ddof=1).values * np.sqrt(252)

    vol_ratio = recent_vol / np.where(baseline_vol == 0, np.finfo(float).eps, baseline_vol)
    is_elevated = vol_ratio > ELEVATED_VOL_RATIO

    return {
        "tickers": resolved_tickers,
        "correlationMatrix": corr.tolist(),
        "annualizedVol": baseline_vol.tolist(),
        "recentVol": recent_vol.tolist(),
        "volRatio": vol_ratio.tolist(),
        "isElevated": is_elevated.tolist(),
        "asOf": returns.index[-1].strftime("%Y-%m-%d"),
    }


def health_score(corr: np.ndarray, weights: np.ndarray) -> float:
    """보유 비중으로 가중한 평균 쌍별 상관계수를 0~100 건강도 점수로 환산한다.

    가중평균 상관계수가 -1(완전 반대)에 가까울수록 100점, +1(완전 동조)에
    가까울수록 0점이 되도록 선형 변환한다.
    """
    n = len(weights)
    if n < 2:
        return 100.0
    weight_sum = 0.0
    weighted_corr_sum = 0.0
    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            w = weights[i] * weights[j]
            weight_sum += w
            weighted_corr_sum += w * corr[i, j]
    avg_corr = weighted_corr_sum / weight_sum if weight_sum > 0 else 0.0
    score = (1 - avg_corr) / 2 * 100
    return float(np.clip(score, 0, 100))


def suggest_low_correlation_shift(
    corr: np.ndarray, weights: np.ndarray, is_elevated: list[bool], cut_ratio: float = 0.25
) -> np.ndarray | None:
    """급등 자산의 비중을 cut_ratio만큼 줄이고, 그 자산과 상관계수가 낮은
    나머지 자산 쪽으로 (낮은 상관계수일수록 더 크게) 재배분한다."""
    n = len(weights)
    elevated_idx = [i for i, flag in enumerate(is_elevated) if flag]
    if not elevated_idx:
        return None

    new_weights = weights.copy()
    freed = 0.0
    for i in elevated_idx:
        cut = new_weights[i] * cut_ratio
        floor_room = new_weights[i] - MIN_WEIGHT
        cut = max(0.0, min(cut, floor_room))
        new_weights[i] -= cut
        freed += cut

    if freed <= 0:
        return None

    others = [i for i in range(n) if i not in elevated_idx]
    if not others:
        return None

    # 급등 자산들과의 평균 상관계수가 낮을수록 더 큰 가중치를 받도록
    # (1 - avgCorr)를 배분 가중치로 쓴다.
    avg_corr_with_elevated = np.array(
        [np.mean([corr[i, e] for e in elevated_idx]) for i in others]
    )
    inv_corr_weight = np.clip(1 - avg_corr_with_elevated, 0.01, None)
    inv_corr_weight = inv_corr_weight / inv_corr_weight.sum()

    for idx, i in enumerate(others):
        room = MAX_WEIGHT - new_weights[i]
        add = min(freed * inv_corr_weight[idx], room)
        new_weights[i] += add

    # 반올림 오차 등으로 합이 1에서 벗어나면 others 중 여유가 가장 큰 자산에 몰아준다.
    diff = 1.0 - new_weights.sum()
    if abs(diff) > 1e-9 and others:
        target = max(others, key=lambda i: MAX_WEIGHT - new_weights[i])
        new_weights[target] = float(np.clip(new_weights[target] + diff, MIN_WEIGHT, MAX_WEIGHT))

    return new_weights
