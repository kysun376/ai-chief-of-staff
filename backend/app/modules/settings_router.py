"""Schedule configuration endpoint."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.db.models import User, ScheduleConfig
from app.scheduler.runner import rebuild_schedule

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("/schedules")
def get_schedules(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    configs = db.query(ScheduleConfig).filter_by(user_id=current_user.id).all()
    return {
        c.module_name: {"hour": c.cron_hour, "minute": c.cron_minute, "enabled": c.enabled}
        for c in configs
    }


@router.post("/schedules")
def update_schedules(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for module_name, cfg in body.items():
        config = db.query(ScheduleConfig).filter_by(user_id=current_user.id, module_name=module_name).first()
        if config:
            config.cron_hour = cfg.get("hour", config.cron_hour)
            config.cron_minute = cfg.get("minute", config.cron_minute)
            config.enabled = cfg.get("enabled", config.enabled)
    db.commit()
    rebuild_schedule(current_user.id)
    return {"saved": True}
