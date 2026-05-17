"""Schedule configuration endpoint."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.db.models import User, ScheduleConfig, UserPreference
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


@router.get("/calendar-ics")
def get_calendar_ics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pref = db.query(UserPreference).filter_by(user_id=current_user.id, pref_key="calendar_ics_url").first()
    return {"ics_url": pref.pref_value if pref else ""}


@router.post("/calendar-ics")
def save_calendar_ics(body: dict, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pref = db.query(UserPreference).filter_by(user_id=current_user.id, pref_key="calendar_ics_url").first()
    if pref:
        pref.pref_value = body.get("ics_url", "")
    else:
        db.add(UserPreference(user_id=current_user.id, pref_key="calendar_ics_url", pref_value=body.get("ics_url", "")))
    db.commit()
    return {"saved": True}
