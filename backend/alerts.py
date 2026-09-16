"""리밸런싱 이탈 감지 + 이메일/푸시 알림 발송.

매일 한 번(스케줄러) 또는 수동으로(main.py의 POST /api/alerts/run) 전체
유저를 돌면서, 각자 rebalancing_settings에 저장한 임계값 기준으로
포트폴리오가 이탈했는지 계산하고 이탈했으면 알림을 보낸다.

이탈 판정 로직(isBreached/scope)은 src/lib/rebalancing.ts와 반드시
같은 규칙을 따라야 한다 — 대시보드에서 "이탈"로 표시되는 자산군과
알림이 실제로 발송되는 기준이 다르면 사용자가 혼란스러워하기 때문이다.
자산군 목록(ASSET_CLASSES) 역시 src/lib/recommendation.ts와 동일해야
한다 (CLAUDE.md의 "5-asset-class model is the seam" 참고).

알림 빈도(daily/weekly)는 "매일 도는 스케줄러가 매번 체크는 하되, 최근
같은 빈도 기간 안에 이미 보낸 적 있으면 건너뛴다"는 방식으로 구현한다
(rebalancing_alerts에 발송 이력을 남겨서 판단) — 그래야 weekly로 설정한
유저에게 매일 알림이 가는 걸 막을 수 있다.
"""

from __future__ import annotations

import os
import smtplib
from datetime import datetime, timedelta, timezone
from email.mime.text import MIMEText
from typing import Literal
from zoneinfo import ZoneInfo

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy import or_, select

import db
from prices import fetch_price

ASSET_CLASSES = ["domesticEquity", "intlEquity", "domesticBond", "intlBond", "alternative"]
CLASS_LABELS = {
    "domesticEquity": "국내주식",
    "intlEquity": "해외주식",
    "domesticBond": "국내채권",
    "intlBond": "해외채권",
    "alternative": "대체자산",
}

FREQUENCY_WINDOWS = {"daily": timedelta(days=1), "weekly": timedelta(days=7)}

AlertStatus = Literal["watch", "action"]

_scheduler: BackgroundScheduler | None = None


def start_scheduler() -> None:
    """앱이 뜰 때 한 번 호출해서, 매일 정해진 시각에 run_alert_check를 돈다.

    daily/weekly 구분은 run_alert_check 내부에서 최근 발송 이력으로
    걸러내므로, 스케줄 자체는 하루에 한 번이면 두 빈도를 모두 커버한다.
    """
    global _scheduler
    if _scheduler is not None:
        return
    scheduler = BackgroundScheduler(timezone=ZoneInfo("Asia/Seoul"))
    scheduler.add_job(run_alert_check, "cron", hour=9, minute=0, id="rebalancing_alert_check")
    scheduler.start()
    _scheduler = scheduler


# ---------------------------------------------------------------------------
# 이탈 판정 (src/lib/rebalancing.ts의 isBreached/scope와 동일한 규칙)
# ---------------------------------------------------------------------------


def is_breached(gap_pct: float, target_weight: float, method: str, threshold: float) -> bool:
    if method == "absolute":
        return abs(gap_pct) > threshold
    if target_weight <= 0:
        return False
    relative_deviation = (abs(gap_pct) / target_weight) * 100
    return relative_deviation > threshold


def determine_breach(
    deviations: dict[str, float],
    weights: dict[str, float],
    method: str,
    threshold: float,
    scope: str,
) -> tuple[bool, float]:
    if not deviations:
        return False, 0.0
    max_abs_deviation = max(abs(gap) for gap in deviations.values())
    if scope == "perClass":
        breached = any(
            is_breached(gap, weights.get(cls, 0), method, threshold)
            for cls, gap in deviations.items()
        )
    else:
        worst_class = max(deviations, key=lambda cls: abs(deviations[cls]))
        breached = is_breached(deviations[worst_class], weights.get(worst_class, 0), method, threshold)
    return breached, max_abs_deviation


def alert_status(max_abs_deviation_pct: float, threshold: float) -> AlertStatus:
    """대시보드의 고정 5%p/10%p 밴드(getRebalancingStatus)는 임계값 설정과
    무관한 화면 표시용이라 알림 심각도에는 그대로 못 쓴다. 대신 유저가
    설정한 임계값의 2배를 넘게 벗어났으면 'action'(즉시 조치 필요), 그
    미만이면 'watch'로 나눈다."""
    return "action" if max_abs_deviation_pct > threshold * 2 else "watch"


# ---------------------------------------------------------------------------
# 포트폴리오 평가금액 계산
# ---------------------------------------------------------------------------


def compute_deviations(
    weights: dict[str, float], holdings: dict[str, list[dict]]
) -> dict[str, float]:
    class_values: dict[str, float] = {}
    for asset_class in ASSET_CLASSES:
        class_values[asset_class] = sum(
            h["quantity"] * fetch_price(h["ticker"]).priceKRW for h in holdings.get(asset_class, [])
        )

    total_value = sum(class_values.values())
    if total_value <= 0:
        return {}

    return {
        asset_class: (class_values[asset_class] / total_value * 100) - weights.get(asset_class, 0)
        for asset_class in ASSET_CLASSES
    }


# ---------------------------------------------------------------------------
# 발송 (SMTP / Web Push) — 자격증명이 없으면 보내지 않고 이유를 남긴다
# ---------------------------------------------------------------------------


def _format_body(status: AlertStatus, max_abs_deviation_pct: float, deviations: dict[str, float]) -> str:
    label = "리밸런싱 필요" if status == "action" else "주의"
    lines = [f"[QUANTFOLIO] 포트폴리오 이탈 알림 - {label}", ""]
    lines.append(f"최대 이탈폭: {max_abs_deviation_pct:.1f}%p")
    lines.append("")
    for asset_class, gap in deviations.items():
        if abs(gap) < 0.05:
            continue
        sign = "+" if gap >= 0 else ""
        lines.append(f"- {CLASS_LABELS[asset_class]}: {sign}{gap:.1f}%p")
    lines.append("")
    lines.append("앱의 리밸런싱 탭에서 자세한 내역을 확인하세요.")
    return "\n".join(lines)


def send_email(
    to_email: str, status: AlertStatus, max_abs_deviation_pct: float, deviations: dict[str, float]
) -> tuple[bool, str | None]:
    host = os.environ.get("SMTP_HOST")
    port = os.environ.get("SMTP_PORT")
    user = os.environ.get("SMTP_USER")
    password = os.environ.get("SMTP_PASSWORD")
    from_email = os.environ.get("ALERT_FROM_EMAIL", user or "")

    if not (host and port and user and password):
        return False, "SMTP 환경변수(SMTP_HOST/PORT/USER/PASSWORD)가 설정되지 않아 이메일을 보내지 않았습니다."

    body = _format_body(status, max_abs_deviation_pct, deviations)
    message = MIMEText(body, _charset="utf-8")
    message["Subject"] = "[QUANTFOLIO] 포트폴리오 리밸런싱 알림"
    message["From"] = from_email
    message["To"] = to_email

    try:
        with smtplib.SMTP(host, int(port), timeout=10) as smtp:
            smtp.starttls()
            smtp.login(user, password)
            smtp.sendmail(from_email, [to_email], message.as_string())
        return True, None
    except Exception as exc:  # noqa: BLE001 - 발송 실패 사유를 그대로 로그에 남긴다
        return False, str(exc)


def send_push(
    conn, user_id: int, status: AlertStatus, max_abs_deviation_pct: float
) -> tuple[bool, str | None]:
    private_key = os.environ.get("VAPID_PRIVATE_KEY")
    claims_email = os.environ.get("VAPID_CLAIMS_EMAIL")
    if not (private_key and claims_email):
        return False, "VAPID_PRIVATE_KEY/VAPID_CLAIMS_EMAIL이 설정되지 않아 푸시를 보내지 않았습니다."

    subscriptions = conn.execute(
        select(db.push_subscriptions).where(db.push_subscriptions.c.user_id == user_id)
    ).mappings().all()
    if not subscriptions:
        return False, "등록된 푸시 구독이 없습니다."

    from pywebpush import WebPushException, webpush

    label = "리밸런싱 필요" if status == "action" else "주의"
    payload = f'{{"title":"QUANTFOLIO","body":"포트폴리오 이탈 {label} (최대 {max_abs_deviation_pct:.1f}%p)"}}'

    sent_any = False
    errors: list[str] = []
    for sub in subscriptions:
        try:
            webpush(
                subscription_info={
                    "endpoint": sub["endpoint"],
                    "keys": {"p256dh": sub["p256dh"], "auth": sub["auth"]},
                },
                data=payload,
                vapid_private_key=private_key,
                vapid_claims={"sub": f"mailto:{claims_email}"},
            )
            sent_any = True
        except WebPushException as exc:
            errors.append(str(exc))

    return sent_any, ("; ".join(errors) if errors else None)


# ---------------------------------------------------------------------------
# 오케스트레이션
# ---------------------------------------------------------------------------


def _last_alert_at(conn, user_id: int) -> datetime | None:
    row = conn.execute(
        select(db.rebalancing_alerts.c.triggered_at)
        .where(db.rebalancing_alerts.c.user_id == user_id)
        .order_by(db.rebalancing_alerts.c.triggered_at.desc())
        .limit(1)
    ).first()
    return row[0] if row else None


def _is_due(last_triggered: datetime | None, frequency: str) -> bool:
    if last_triggered is None:
        return True
    if last_triggered.tzinfo is None:
        last_triggered = last_triggered.replace(tzinfo=timezone.utc)
    window = FREQUENCY_WINDOWS.get(frequency, FREQUENCY_WINDOWS["weekly"])
    return datetime.now(timezone.utc) - last_triggered >= window


def run_alert_check() -> dict:
    with db.engine.connect() as conn:
        candidates = conn.execute(
            select(
                db.rebalancing_settings,
                db.users.c.email,
                db.portfolios.c.weights,
                db.portfolios.c.holdings,
            )
            .select_from(
                db.rebalancing_settings.join(
                    db.users, db.users.c.id == db.rebalancing_settings.c.user_id
                ).join(db.portfolios, db.portfolios.c.user_id == db.rebalancing_settings.c.user_id)
            )
            .where(
                or_(
                    db.rebalancing_settings.c.alert_email.is_(True),
                    db.rebalancing_settings.c.alert_push.is_(True),
                )
            )
        ).mappings().all()

    results: list[dict] = []
    alerts_triggered = 0

    for row in candidates:
        user_id = row["user_id"]
        try:
            deviations = compute_deviations(row["weights"], row["holdings"])
        except Exception as exc:  # noqa: BLE001 - 시세 조회 실패는 이 유저만 건너뛴다
            results.append({"userId": user_id, "error": f"시세 조회 실패: {exc}"})
            continue

        breached, max_abs_deviation = determine_breach(
            deviations, row["weights"], row["method"], row["threshold"], row["scope"]
        )
        if not breached:
            results.append({"userId": user_id, "breached": False})
            continue

        with db.engine.begin() as conn:
            if not _is_due(_last_alert_at(conn, user_id), row["alert_frequency"]):
                results.append({"userId": user_id, "breached": True, "skipped": "frequency"})
                continue

            status = alert_status(max_abs_deviation, row["threshold"])
            email_sent, email_error = (False, None)
            push_sent, push_error = (False, None)

            if row["alert_email"]:
                email_sent, email_error = send_email(row["email"], status, max_abs_deviation, deviations)
            if row["alert_push"]:
                push_sent, push_error = send_push(conn, user_id, status, max_abs_deviation)

            error_parts = [e for e in (email_error, push_error) if e]

            conn.execute(
                db.rebalancing_alerts.insert().values(
                    user_id=user_id,
                    status=status,
                    max_abs_deviation_pct=max_abs_deviation,
                    deviations=deviations,
                    email_sent=email_sent,
                    push_sent=push_sent,
                    error_message="; ".join(error_parts) if error_parts else None,
                )
            )

        alerts_triggered += 1
        results.append(
            {
                "userId": user_id,
                "breached": True,
                "status": status,
                "emailSent": email_sent,
                "pushSent": push_sent,
            }
        )

    return {
        "usersChecked": len(candidates),
        "alertsTriggered": alerts_triggered,
        "results": results,
    }
