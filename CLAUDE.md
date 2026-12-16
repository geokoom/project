# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

QUANTFOLIO — a Korean-language ETF portfolio recommendation and rebalancing-monitoring app (see [PRD.md](PRD.md) and [PRD_보완사항_데이터분석_리스크관리.md](PRD_보완사항_데이터분석_리스크관리.md) for full product spec). Two independent services in one repo:

- `src/` — Next.js 16 (App Router, React 19) frontend
- `backend/` — FastAPI service doing market data, portfolio optimization, backtesting, and Monte Carlo simulation

They are not integrated via Next.js API routes; the frontend calls the FastAPI service directly over HTTP.

## Commands

Frontend (from repo root):
```bash
npm run dev     # next dev on port 3001
npm run build
npm run start   # port 3001
npm run lint
```

Backend (from `backend/`, using the existing `.venv`):
```bash
source .venv/bin/activate
uvicorn main:app --reload --port 8000
```
The frontend expects the backend at `http://localhost:8000` by default (override with `NEXT_PUBLIC_API_BASE_URL`). There is no test suite for either service.

## Architecture

**Frontend routing split.** `src/app/(app)/*` is a route group sharing the sidebar dashboard shell (`src/app/(app)/layout.tsx` + `src/components/dashboard/sidebar.tsx`): dashboard, recommend, rebalancing, backtest, reports, settings. Auth-adjacent pages (`login`, `signup`, `forgot-password`, `onboarding`) live outside that group at the top level and render without the sidebar. There is no real auth backend — these screens are UI only.

**Portfolio state lives in localStorage, not a database.** [src/lib/portfolio.ts](src/lib/portfolio.ts) reads/writes a single `quantfolio_portfolio` key and exposes it via `useSyncExternalStore`, syncing across tabs by dispatching a synthetic `storage` event on write (same-tab `localStorage` writes don't fire native `storage` events). Any UI that needs the confirmed portfolio should go through `usePortfolio()`/`getPortfolio()`, not read localStorage directly.

**The 5-asset-class model is the seam between frontend and backend.** [src/lib/recommendation.ts](src/lib/recommendation.ts) hardcodes exactly one ETF ticker per asset class (`domesticEquity`→069500 KRX, `intlEquity`→VOO, `domesticBond`→152380 KRX, `intlBond`→IEF, `alternative`→132030 KRX). All optimization/backtest/Monte Carlo calls key off these five classes and their tickers — adding an asset class or swapping a fund means updating `ETF_BY_CLASS` here, which flows through to every dashboard.

**Backend has two separate data-fetching tiers, deliberately not sharing a cache:**
- `main.py`'s `fetch_krx_price`/`fetch_us_price` — real-time-ish quotes (last 5-14 days via pykrx/yfinance), in-memory cached for 60s. Backs `/api/prices`.
- `data_pipeline.py`'s `get_historical_prices`/`get_returns_matrix` — long daily history for optimization/backtest/Monte Carlo, cached to parquet files in `backend/data_cache/` and refreshed once every 24h. This stands in for the Postgres/Supabase batch layer the PRD assumes; the module is written so only the storage implementation would need to change later.

KRX tickers are numeric strings (routed to pykrx); everything else is routed to yfinance and converted to KRW using a cached USD/KRW rate (`KRW=X`).

**Optimization/backtest/Monte Carlo endpoints** (`backend/optimizer.py`, `backend/backtest.py`, `backend/monte_carlo.py`) implement specific PRD decisions noted in their module docstrings — e.g. Ledoit-Wolf shrinkage covariance instead of sample covariance, exposing raw lookback windows to the frontend instead of picking a "correct" period, and offering both normal and historical-bootstrap distributions for Monte Carlo. Read the relevant docstring before changing these — the choice is usually a deliberate response to a risk called out in `PRD_보완사항_데이터분석_리스크관리.md`.

**Frontend API client:** [src/lib/market-api.ts](src/lib/market-api.ts) is the single place that calls the FastAPI backend; each endpoint has a typed `fetch*` wrapper. Add new backend calls here rather than calling `fetch` from components directly.
