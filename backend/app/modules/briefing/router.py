from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import get_current_user
from app.db.models import User
from app.modules.briefing import service

router = APIRouter(prefix="/modules/briefing", tags=["briefing"])


@router.post("/run")
def run_briefing(background_tasks: BackgroundTasks, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    background_tasks.add_task(service.run_briefing, db, current_user, "on_demand")
    return {"status": "started"}


@router.get("/results")
def get_results(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    meetings = service.get_latest_results(db, current_user)
    return [
        {
            "id": m.id, "gcal_event_id": m.gcal_event_id, "title": m.title,
            "start_time": m.start_time, "end_time": m.end_time,
            "attendees": m.attendees, "pre_brief": m.pre_brief,
            "last_spoke": m.last_spoke, "dossier": m.dossier,
        }
        for m in meetings
    ]


@router.get("/status")
def get_status(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    run = service.get_last_run(db, current_user)
    return {"module": "briefing", "last_run_at": run.started_at if run else None, "last_run_status": run.status if run else None}
