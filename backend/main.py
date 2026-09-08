import time
from datetime import datetime, timedelta
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import numpy as np

import data_pipeline as dp
import optimizer as opt
import backtest as bt
import monte_carlo as mc

app = FastAPI(title="QUANTFOLIO Market Data API")

RISK_FREE_RATE = 0.03
OptimizationMethod = Literal["meanVariance", "minVariance", "riskParity"]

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


def _parse_tickers(tickers: str) -> list[str]:
    parsed = [t.strip() for t in tickers.split(",") if t.strip()]
    if not parsed:
        raise HTTPException(status_code=400, detail="tickers is required")
    return parsed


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
    tickers: str = Query(..., description="Comma-separated tickers"),
    method: OptimizationMethod = Query("meanVariance"),
    riskAversion: float = Query(5.5, description="위험회피계수 λ (meanVariance에서만 사용)"),
    years: int = Query(3, ge=1, le=10, description="lookback window (년)"),
):
    ticker_list = _parse_tickers(tickers)
    try:
        returns = dp.get_returns_matrix(ticker_list, years=years)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"히스토리컬 데이터를 불러오지 못했습니다: {exc}") from exc

    if returns.shape[0] < 60:
        raise HTTPException(status_code=502, detail="최적화에 필요한 공통 거래일 데이터가 부족합니다.")

    mu, cov, resolved_tickers = opt.estimate_moments(returns)

    if method == "meanVariance":
        w = opt.mean_variance_weights(mu, cov, risk_aversion=riskAversion)
    elif method == "minVariance":
        w = opt.min_variance_weights(cov)
    else:
        w = opt.risk_parity_weights(cov)

    expected_return, expected_vol = opt.portfolio_performance(w, mu, cov)
    sharpe = (expected_return - RISK_FREE_RATE) / expected_vol if expected_vol > 0 else 0.0

    return OptimizeResult(
        weights={t: round(float(wi) * 100, 2) for t, wi in zip(resolved_tickers, w)},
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
    tickers: str = Query(..., description="Comma-separated tickers"),
    years: int = Query(3, ge=1, le=10),
    points: int = Query(20, ge=5, le=50),
):
    ticker_list = _parse_tickers(tickers)
    try:
        returns = dp.get_returns_matrix(ticker_list, years=years)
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


@app.get("/api/health")
def health():
    return {"status": "ok"}
