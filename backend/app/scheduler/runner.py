from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

scheduler = AsyncIOScheduler()


def _get_module_job(module_name: str):
    from app.scheduler.jobs import (
        run_comms_for_user,
        run_briefing_for_user,
        run_market_scan_for_user,
        run_goal_setting_for_user,
    )
    return {
        "comms": run_comms_for_user,
        "briefing": run_briefing_for_user,
        "market_scan": run_market_scan_for_user,
        "goal_setting": run_goal_setting_for_user,
    }.get(module_name)


def rebuild_schedule(user_id: str):
    from app.database import SessionLocal
    from app.db.models import ScheduleConfig

    with SessionLocal() as db:
        configs = db.query(ScheduleConfig).filter_by(user_id=user_id, enabled=True).all()
        for cfg in configs:
            job_fn = _get_module_job(cfg.module_name)
            if not job_fn:
                continue
            job_id = f"{user_id}_{cfg.module_name}"
            scheduler.add_job(
                job_fn,
                CronTrigger(
                    hour=cfg.cron_hour,
                    minute=cfg.cron_minute,
                    day_of_week=cfg.cron_day_of_week if cfg.cron_day_of_week != "*" else None,
                ),
                id=job_id,
                args=[user_id],
                replace_existing=True,
                misfire_grace_time=3600,
            )


def start_scheduler():
    """Called once at app startup."""
    from app.database import SessionLocal
    from app.db.models import User

    with SessionLocal() as db:
        users = db.query(User).all()
        for user in users:
            rebuild_schedule(user.id)

    if not scheduler.running:
        scheduler.start()
