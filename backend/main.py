import os
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import text

import numpy as np

import data_pipeline as dp
import optimizer as opt
import backtest as bt
import monte_carlo as mc
import portfolio_health as ph
import report as rpt
import alerts
from db import engine
from prices import PricePoint, fetch_krx_price, fetch_us_price

app = FastAPI(title="QUANTFOLIO Market Data API")

RISK_FREE_RATE = 0.03
OptimizationMethod = Literal["meanVariance", "minVariance", "riskParity"]

# 로컬 개발용 origin은 항상 허용하고, 배포된 프론트엔드 도메인은
# ALLOWED_ORIGINS(콤마 구분) 환경변수로 추가한다 — 나중에 커스텀 도메인이
# 생기는 등 도메인이 바뀌어도 코드 수정 없이 Railway 환경변수만 고치면 된다.
_default_origins = ["http://localhost:3001", "http://127.0.0.1:3001"]
# CORSMiddleware compares origins as exact strings, and browsers never send a
# trailing slash in the Origin header — strip one here so a value like
# "https://foo.vercel.app/" (an easy copy-paste mistake) still matches.
_extra_origins = [
    o.strip().rstrip("/") for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_default_origins + _extra_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

alerts.start_scheduler()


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


def _parse_tickers(tickers: str) -> list[str]:
    parsed = [t.strip() for t in tickers.split(",") if t.strip()]
    if not parsed:
        raise HTTPException(status_code=400, detail="tickers is required")
    return parsed


def _parse_class_tickers(
    domesticEquity: str, intlEquity: str, domesticBond: str, intlBond: str, alternative: str
) -> dict[str, list[str]]:
    return {
        "domesticEquity": _parse_tickers(domesticEquity),
        "intlEquity": _parse_tickers(intlEquity),
        "domesticBond": _parse_tickers(domesticBond),
        "intlBond": _parse_tickers(intlBond),
        "alternative": _parse_tickers(alternative),
    }


class OptimizeResult(BaseModel):
    weights: dict[str, float]
    expectedReturn: float
    expectedVolatility: float
    sharpeRatio: float
    lookbackYears: int
    tradingDays: int
    asOf: str


@app.get("/api/optimize", response_model=OptimizeResult)
def optimize(
    domesticEquity: str = Query(..., description="국내주식 후보 종목(콤마구분)"),
    intlEquity: str = Query(..., description="해외주식 후보 종목(콤마구분)"),
    domesticBond: str = Query(..., description="국내채권 후보 종목(콤마구분)"),
    intlBond: str = Query(..., description="해외채권 후보 종목(콤마구분)"),
    alternative: str = Query(..., description="대체자산 후보 종목(콤마구분)"),
    method: OptimizationMethod = Query("meanVariance"),
    riskAversion: float = Query(5.5, description="위험회피계수 λ (meanVariance에서만 사용)"),
    years: int = Query(3, ge=1, le=10, description="lookback window (년)"),
):
    class_tickers = _parse_class_tickers(domesticEquity, intlEquity, domesticBond, intlBond, alternative)
    try:
        returns = opt.build_class_returns(class_tickers, years=years)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"히스토리컬 데이터를 불러오지 못했습니다: {exc}") from exc

    if returns.shape[0] < 60:
        raise HTTPException(status_code=502, detail="최적화에 필요한 공통 거래일 데이터가 부족합니다.")

    mu, cov, resolved_classes = opt.estimate_moments(returns)

    if method == "meanVariance":
        w = opt.mean_variance_weights(mu, cov, risk_aversion=riskAversion)
    elif method == "minVariance":
        w = opt.min_variance_weights(cov)
    else:
        w = opt.risk_parity_weights(cov)

    expected_return, expected_vol = opt.portfolio_performance(w, mu, cov)
    sharpe = (expected_return - RISK_FREE_RATE) / expected_vol if expected_vol > 0 else 0.0

    return OptimizeResult(
        weights={c: round(float(wi) * 100, 2) for c, wi in zip(resolved_classes, w)},
        expectedReturn=round(expected_return * 100, 2),
        expectedVolatility=round(expected_vol * 100, 2),
        sharpeRatio=round(sharpe, 2),
        lookbackYears=years,
        tradingDays=int(returns.shape[0]),
        asOf=returns.index[-1].strftime("%Y-%m-%d"),
    )


class FrontierPoint(BaseModel):
    expectedReturn: float
    expectedVolatility: float


class FrontierResult(BaseModel):
    points: list[FrontierPoint]
    lookbackYears: int
    tradingDays: int


@app.get("/api/efficient-frontier", response_model=FrontierResult)
def efficient_frontier(
    domesticEquity: str = Query(...),
    intlEquity: str = Query(...),
    domesticBond: str = Query(...),
    intlBond: str = Query(...),
    alternative: str = Query(...),
    years: int = Query(3, ge=1, le=10),
    points: int = Query(20, ge=5, le=50),
):
    class_tickers = _parse_class_tickers(domesticEquity, intlEquity, domesticBond, intlBond, alternative)
    try:
        returns = opt.build_class_returns(class_tickers, years=years)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"히스토리컬 데이터를 불러오지 못했습니다: {exc}") from exc

    if returns.shape[0] < 60:
        raise HTTPException(status_code=502, detail="최적화에 필요한 공통 거래일 데이터가 부족합니다.")

    mu, cov, _ = opt.estimate_moments(returns)
    frontier_points = opt.efficient_frontier(mu, cov, n_points=points)

    return FrontierResult(
        points=[
            FrontierPoint(
                expectedReturn=round(p["expectedReturn"] * 100, 2),
                expectedVolatility=round(p["expectedVolatility"] * 100, 2),
            )
            for p in frontier_points
        ],
        lookbackYears=years,
        tradingDays=int(returns.shape[0]),
    )


def _parse_weight_map(tickers: list[str], weights: str) -> dict[str, float]:
    weight_list = [float(w) for w in weights.split(",") if w.strip()]
    if len(weight_list) != len(tickers):
        raise HTTPException(status_code=400, detail="tickers와 weights 개수가 일치해야 합니다.")
    total = sum(weight_list)
    if total <= 0:
        raise HTTPException(status_code=400, detail="weights 합이 0보다 커야 합니다.")
    return {t: w / total for t, w in zip(tickers, weight_list)}


class BacktestMetrics(BaseModel):
    totalReturn: float
    cagr: float
    mdd: float
    volatility: float
    sharpeRatio: float
    sortinoRatio: float
    var95: float
    cvar95: float
    winRate: float


def _to_backtest_metrics(m: dict) -> BacktestMetrics:
    return BacktestMetrics(
        totalReturn=round(m["totalReturn"] * 100, 2),
        cagr=round(m["cagr"] * 100, 2),
        mdd=round(m["mdd"] * 100, 2),
        volatility=round(m["volatility"] * 100, 2),
        sharpeRatio=round(m["sharpeRatio"], 2),
        sortinoRatio=round(m["sortinoRatio"], 2),
        var95=round(m["var95"] * 100, 2),
        cvar95=round(m["cvar95"] * 100, 2),
        winRate=round(m["winRate"] * 100, 2),
    )


class BacktestSeriesPoint(BaseModel):
    date: str
    portfolio: float
    benchmark: float


class RollingSharpePoint(BaseModel):
    date: str
    value: float


class BacktestResult(BaseModel):
    series: list[BacktestSeriesPoint]
    rollingSharpe: list[RollingSharpePoint]
    portfolioMetrics: BacktestMetrics
    benchmarkMetrics: BacktestMetrics
    lookbackYears: int
    rebalanceFrequency: str
    benchmark: str


RebalanceFrequency = Literal["none", "quarterly", "semiannual", "annual"]
BenchmarkKey = Literal["kospi", "sp500"]


@app.get("/api/backtest", response_model=BacktestResult)
def backtest(
    tickers: str = Query(...),
    weights: str = Query(..., description="tickers와 같은 순서의 콤마구분 비중"),
    years: int = Query(5, ge=1, le=10),
    rebalanceFreq: RebalanceFrequency = Query("quarterly"),
    benchmark: BenchmarkKey = Query("kospi"),
):
    ticker_list = _parse_tickers(tickers)
    weight_map = _parse_weight_map(ticker_list, weights)

    try:
        result = bt.run_backtest(ticker_list, weight_map, years, rebalanceFreq, benchmark)
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"백테스트를 계산하지 못했습니다: {exc}") from exc

    pf_index = result["portfolioIndex"]
    bm_index = result["benchmarkIndex"]
    series = [
        BacktestSeriesPoint(date=d.strftime("%Y-%m-%d"), portfolio=round(float(pf), 4), benchmark=round(float(bm), 4))
        for d, pf, bm in zip(pf_index.index, pf_index.values, bm_index.values)
    ]
    rolling = [
        RollingSharpePoint(date=d.strftime("%Y-%m-%d"), value=round(float(v), 2))
        for d, v in result["portfolioMetrics"]["rollingSharpe"].items()
    ]

    return BacktestResult(
        series=series,
        rollingSharpe=rolling,
        portfolioMetrics=_to_backtest_metrics(result["portfolioMetrics"]),
        benchmarkMetrics=_to_backtest_metrics(result["benchmarkMetrics"]),
        lookbackYears=years,
        rebalanceFrequency=rebalanceFreq,
        benchmark=benchmark,
    )


class FrequencyCompareRow(BaseModel):
    frequency: RebalanceFrequency
    cagr: float
    mdd: float
    sharpeRatio: float
    volatility: float


@app.get("/api/backtest/rebalance-comparison", response_model=list[FrequencyCompareRow])
def rebalance_comparison(
    tickers: str = Query(...),
    weights: str = Query(...),
    years: int = Query(5, ge=1, le=10),
):
    ticker_list = _parse_tickers(tickers)
    weight_map = _parse_weight_map(ticker_list, weights)

    try:
        results = bt.compare_rebalance_frequencies(ticker_list, weight_map, years)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"비교를 계산하지 못했습니다: {exc}") from exc

    return [
        FrequencyCompareRow(
            frequency=freq,  # type: ignore[arg-type]
            cagr=round(m["cagr"] * 100, 2),
            mdd=round(m["mdd"] * 100, 2),
            sharpeRatio=round(m["sharpeRatio"], 2),
            volatility=round(m["volatility"] * 100, 2),
        )
        for freq, m in results.items()
    ]


class MonteCarloRiskMetrics(BaseModel):
    var95: float
    cvar95: float
    probLoss: float


class MonteCarloHistogram(BaseModel):
    binEdges: list[float]
    counts: list[int]


class MonteCarloKde(BaseModel):
    x: list[float]
    density: list[float]


class MonteCarloResult(BaseModel):
    timeYears: list[float]
    samplePaths: list[list[float]]
    medianPath: list[float]
    p10Path: list[float]
    p90Path: list[float]
    histogram: MonteCarloHistogram
    kde: MonteCarloKde
    goalAmount: float | None
    goalAchievementRate: float | None
    riskMetrics: MonteCarloRiskMetrics
    years: int
    simulations: int
    distribution: str
    initialAmount: float


DistributionKind = Literal["normal", "bootstrap"]


@app.get("/api/monte-carlo", response_model=MonteCarloResult)
def monte_carlo(
    tickers: str = Query(...),
    weights: str = Query(...),
    initialAmount: float = Query(..., gt=0),
    years: int = Query(10, ge=1, le=30),
    simulations: int = Query(1000, ge=100, le=2000),
    distribution: DistributionKind = Query("bootstrap"),
    lookbackYears: int = Query(3, ge=1, le=10),
    goalAmount: float | None = Query(None, gt=0),
):
    ticker_list = _parse_tickers(tickers)
    weight_map = _parse_weight_map(ticker_list, weights)
    w = np.array([weight_map[t] for t in ticker_list])

    try:
        returns = dp.get_returns_matrix(ticker_list, years=lookbackYears)
        mu, cov, resolved_tickers = opt.estimate_moments(returns)
        # resolved_tickers는 returns.columns 순서와 같으므로 w도 같은 순서로 재정렬
        order = [ticker_list.index(t) for t in resolved_tickers]
        w_ordered = w[order]
        result = mc.simulate(
            mu,
            cov,
            w_ordered,
            years,
            simulations,
            distribution,
            initial_amount=initialAmount,
            goal_amount=goalAmount,
            historical_returns=returns,
        )
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"몬테카를로 시뮬레이션을 계산하지 못했습니다: {exc}") from exc

    return MonteCarloResult(
        timeYears=result["timeYears"],
        samplePaths=result["samplePaths"],
        medianPath=result["medianPath"],
        p10Path=result["p10Path"],
        p90Path=result["p90Path"],
        histogram=MonteCarloHistogram(**result["histogram"]),
        kde=MonteCarloKde(**result["kde"]),
        goalAmount=result["goalAmount"],
        goalAchievementRate=(
            round(result["goalAchievementRate"] * 100, 2)
            if result["goalAchievementRate"] is not None
            else None
        ),
        riskMetrics=MonteCarloRiskMetrics(
            var95=round(result["riskMetrics"]["var95"] * 100, 2),
            cvar95=round(result["riskMetrics"]["cvar95"] * 100, 2),
            probLoss=round(result["riskMetrics"]["probLoss"] * 100, 2),
        ),
        years=result["years"],
        simulations=result["simulations"],
        distribution=result["distribution"],
        initialAmount=result["initialAmount"],
    )


class PortfolioHealthAsset(BaseModel):
    ticker: str
    weight: float
    annualizedVol: float
    recentVol: float
    volRatio: float
    isElevated: bool


class PortfolioHealthResult(BaseModel):
    tickers: list[str]
    correlationMatrix: list[list[float]]
    assets: list[PortfolioHealthAsset]
    healthScore: float
    suggestedWeights: dict[str, float] | None
    lookbackYears: int
    recentWindowDays: int
    asOf: str


@app.get("/api/portfolio-health", response_model=PortfolioHealthResult)
def portfolio_health(
    tickers: str = Query(...),
    weights: str = Query(..., description="tickers와 같은 순서의 콤마구분 현재 비중"),
    years: int = Query(3, ge=1, le=10),
    recentWindowDays: int = Query(20, ge=5, le=60),
):
    ticker_list = _parse_tickers(tickers)
    weight_map = _parse_weight_map(ticker_list, weights)

    try:
        result = ph.compute_health(ticker_list, years=years, recent_window_days=recentWindowDays)
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"건강도를 계산하지 못했습니다: {exc}") from exc

    resolved = result["tickers"]
    w = np.array([weight_map[t] for t in resolved])
    corr = np.array(result["correlationMatrix"])

    score = ph.health_score(corr, w)
    suggested = ph.suggest_low_correlation_shift(corr, w, result["isElevated"])

    assets = [
        PortfolioHealthAsset(
            ticker=t,
            weight=round(float(w[i]) * 100, 2),
            annualizedVol=round(float(result["annualizedVol"][i]) * 100, 2),
            recentVol=round(float(result["recentVol"][i]) * 100, 2),
            volRatio=round(float(result["volRatio"][i]), 2),
            isElevated=bool(result["isElevated"][i]),
        )
        for i, t in enumerate(resolved)
    ]

    return PortfolioHealthResult(
        tickers=resolved,
        correlationMatrix=[[round(float(v), 4) for v in row] for row in result["correlationMatrix"]],
        assets=assets,
        healthScore=round(score, 1),
        suggestedWeights=(
            {t: round(float(sw) * 100, 2) for t, sw in zip(resolved, suggested)}
            if suggested is not None
            else None
        ),
        lookbackYears=years,
        recentWindowDays=recentWindowDays,
        asOf=result["asOf"],
    )


class RiskContributionAsset(BaseModel):
    ticker: str
    weight: float
    riskContributionPct: float
    volContributionPct: float


class RiskContributionResult(BaseModel):
    assets: list[RiskContributionAsset]
    portfolioVolatility: float
    lookbackYears: int
    asOf: str


@app.get("/api/report/risk-contribution", response_model=RiskContributionResult)
def risk_contribution(
    tickers: str = Query(...),
    weights: str = Query(..., description="tickers와 같은 순서의 콤마구분 현재 비중"),
    years: int = Query(3, ge=1, le=10),
):
    ticker_list = _parse_tickers(tickers)
    weight_map = _parse_weight_map(ticker_list, weights)

    try:
        result = rpt.compute_risk_contribution(ticker_list, weight_map, years=years)
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"리스크 기여도를 계산하지 못했습니다: {exc}") from exc

    vol = result["portfolioVolatility"]
    assets = [
        RiskContributionAsset(
            ticker=t,
            weight=round(result["weights"][i] * 100, 2),
            riskContributionPct=round(result["riskContributionPct"][i] * 100, 2),
            volContributionPct=round(result["volContribution"][i] * 100, 2),
        )
        for i, t in enumerate(result["tickers"])
    ]

    return RiskContributionResult(
        assets=assets,
        portfolioVolatility=round(vol * 100, 2),
        lookbackYears=years,
        asOf=result["asOf"],
    )


class ReturnContributionAsset(BaseModel):
    ticker: str
    assetReturn: float
    contribution: float


ReturnContributionPeriodKey = Literal["1m", "3m", "6m", "1y"]


class ReturnContributionPeriod(BaseModel):
    period: ReturnContributionPeriodKey
    startDate: str
    portfolioReturn: float
    assets: list[ReturnContributionAsset]


class ReturnContributionResult(BaseModel):
    periods: list[ReturnContributionPeriod]
    asOf: str


@app.get("/api/report/return-contribution", response_model=ReturnContributionResult)
def return_contribution(
    tickers: str = Query(...),
    weights: str = Query(..., description="tickers와 같은 순서의 콤마구분 현재 비중"),
    years: int = Query(2, ge=1, le=5),
):
    ticker_list = _parse_tickers(tickers)
    weight_map = _parse_weight_map(ticker_list, weights)

    try:
        result = rpt.compute_return_contribution(ticker_list, weight_map, years=years)
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"수익 기여도를 계산하지 못했습니다: {exc}") from exc

    periods = [
        ReturnContributionPeriod(
            period=key,  # type: ignore[arg-type]
            startDate=period["startDate"],
            portfolioReturn=round(period["portfolioReturn"] * 100, 2),
            assets=[
                ReturnContributionAsset(
                    ticker=t,
                    assetReturn=round(period["assetReturn"][i] * 100, 2),
                    contribution=round(period["contribution"][i] * 100, 2),
                )
                for i, t in enumerate(period["tickers"])
            ],
        )
        for key, period in result["periods"].items()
    ]

    return ReturnContributionResult(periods=periods, asOf=result["asOf"])


@app.get("/api/health")
def health():
    return {"status": "ok", "allowedOrigins": _default_origins + _extra_origins}


@app.get("/api/health/db")
def health_db():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=503, detail=f"DB 연결 실패: {exc}") from exc
    return {"status": "ok"}


class AlertCheckSummary(BaseModel):
    usersChecked: int
    alertsTriggered: int
    results: list[dict]


@app.post("/api/alerts/run", response_model=AlertCheckSummary)
def run_alerts():
    """리밸런싱 이탈 체크 + 알림 발송을 즉시 1회 실행한다.

    스케줄러(alerts.start_scheduler)가 주기적으로 호출하는 것과 같은
    함수라서, 매일/매주 기다리지 않고도 수동으로 동작을 검증할 수 있다.
    """
    result = alerts.run_alert_check()
    return AlertCheckSummary(**result)
