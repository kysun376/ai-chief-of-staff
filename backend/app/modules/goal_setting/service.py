"""Goal Setting — Phase 6 implementation stub."""
from datetime import date, datetime, timedelta
from sqlalchemy.orm import Session
from app.db.models import User, ModuleRun, AccountabilityReport, UserGoal, ActionItem


def _start_run(db, user, run_type):
    run = ModuleRun(user_id=user.id, module_name="goal_setting", run_type=run_type, status="running")
    db.add(run); db.commit(); db.refresh(run)
    return run


def _finish_run(db, run, status="success", error=None):
    run.status = status; run.error_msg = error; run.finished_at = datetime.utcnow()
    db.commit()


def run_goal_setting(db: Session, user: User, run_type: str = "on_demand") -> dict:
    run = _start_run(db, user, run_type)
    try:
        result = _process_accountability(db, user)
        _finish_run(db, run)
        return {"run_id": run.id, "status": "success", **result}
    except Exception as e:
        _finish_run(db, run, "error", str(e))
        raise


def _process_accountability(db: Session, user: User) -> dict:
    from app.integrations.google.calendar import fetch_events_range
    from app.integrations.google.gmail import fetch_sent_contact_frequency
    from app.integrations.llm import generate_accountability_report

    week_start = date.today() - timedelta(days=date.today().weekday())
    goals = db.query(UserGoal).filter_by(user_id=user.id).order_by(UserGoal.created_at.desc()).limit(5).all()
    goal_texts = [g.goal_text for g in goals]

    seven_days_ago = datetime.utcnow() - timedelta(days=7)
    events = fetch_events_range(user, seven_days_ago, datetime.utcnow())

    contact_freq = fetch_sent_contact_frequency(user, days=14)
    stale = [c for c, last_sent in contact_freq.items() if (datetime.utcnow() - last_sent).days >= 14]

    report_text = generate_accountability_report(user.id, goal_texts, events, stale)

    time_audit = _categorize_events(events, goal_texts)

    report = db.query(AccountabilityReport).filter_by(user_id=user.id, week_start=week_start).first()
    if report:
        report.time_audit = time_audit
        report.stale_stakeholders = stale
        report.report_text = report_text
    else:
        db.add(AccountabilityReport(
            user_id=user.id, week_start=week_start,
            time_audit=time_audit, stale_stakeholders=stale, report_text=report_text,
        ))

    for contact in stale[:5]:
        db.add(ActionItem(
            user_id=user.id,
            title=f"Reconnect with {contact}",
            notes=f"No contact in 14+ days",
            priority="low",
            source_module="goal_setting",
        ))

    db.commit()
    return {"week_start": str(week_start), "report": report_text, "stale_count": len(stale)}


def _categorize_events(events: list[dict], goals: list[str]) -> dict:
    categories: dict[str, int] = {}
    for event in events:
        title = (event.get("summary") or "Other").strip()
        duration = event.get("duration_minutes", 30)
        categories[title] = categories.get(title, 0) + duration
    total = sum(categories.values()) or 1
    return {k: round(v / total * 100, 1) for k, v in sorted(categories.items(), key=lambda x: -x[1])}


def get_latest_report(db: Session, user: User) -> AccountabilityReport | None:
    week_start = date.today() - timedelta(days=date.today().weekday())
    return db.query(AccountabilityReport).filter_by(user_id=user.id, week_start=week_start).first()


def get_last_run(db: Session, user: User) -> ModuleRun | None:
    return db.query(ModuleRun).filter_by(user_id=user.id, module_name="goal_setting").order_by(ModuleRun.started_at.desc()).first()
