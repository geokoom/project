"""DATABASE_URL이 가리키는 Supabase Postgres 연결.

스키마는 계속 Drizzle(../drizzle/schema.ts)이 소유한다 — 마이그레이션은
`npx drizzle-kit generate`/`migrate`로만 만들고, 여기서는 이미 존재하는
테이블을 그대로 매핑해서 읽고 쓰기만 한다(테이블 생성/변경 없음).

리밸런싱 알림 스케줄러가 설정을 읽고(rebalancing_settings, portfolios,
push_subscriptions) 발송 로그를 쓰는(rebalancing_alerts) 용도로 쓴다.

Supabase의 세션 풀러(6543, PgBouncer transaction mode)는 서버사이드
prepared statement를 지원하지 않는다 — Next.js 쪽 db.ts가 postgres.js를
`{ prepare: false }`로 쓰는 것과 같은 이유로, 여기서는 기본적으로
서버사이드 prepare를 하지 않는 psycopg2를 드라이버로 쓴다.
"""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Double,
    Integer,
    JSON,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
)
from sqlalchemy.orm import sessionmaker

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DATABASE_URL = os.environ["DATABASE_URL"]

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine)

metadata = MetaData()

users = Table(
    "users",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("email", String),
)

portfolios = Table(
    "portfolios",
    metadata,
    Column("user_id", Integer, primary_key=True),
    Column("weights", JSON),
    Column("holdings", JSON),
    Column("last_rebalanced_at", DateTime),
)

# method/scope/alert_frequency/status는 DB에서 native enum 타입이지만,
# 문자열로 주고받아도 Postgres가 컬럼 타입에 맞춰 암묵적으로 캐스팅한다.
rebalancing_settings = Table(
    "rebalancing_settings",
    metadata,
    Column("user_id", Integer, primary_key=True),
    Column("method", String),
    Column("threshold", Double),
    Column("scope", String),
    Column("alert_frequency", String),
    Column("alert_email", Boolean),
    Column("alert_push", Boolean),
    Column("updated_at", DateTime),
)

push_subscriptions = Table(
    "push_subscriptions",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("user_id", Integer),
    Column("endpoint", Text),
    Column("p256dh", Text),
    Column("auth", Text),
    Column("user_agent", Text),
    Column("created_at", DateTime),
    Column("last_seen_at", DateTime),
)

rebalancing_alerts = Table(
    "rebalancing_alerts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("user_id", Integer),
    Column("status", String),
    Column("max_abs_deviation_pct", Double),
    Column("deviations", JSON),
    Column("email_sent", Boolean),
    Column("push_sent", Boolean),
    Column("error_message", Text),
    Column("triggered_at", DateTime),
)
