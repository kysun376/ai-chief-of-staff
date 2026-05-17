from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, BackgroundTasks, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import get_current_user
from app.db.models import User
from app.modules.briefing import service

router = APIRouter(prefix="/modules/briefing", tags=["briefing"])


@router.post("/run")
def run_briefing(
    background_tasks: BackgroundTasks,
    date_str: Optional[str] = Query(None, alias="date", description="YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from app.database import SessionLocal
    target_date = date.fromisoformat(date_str) if date_str else None
    user_id = current_user.id

    def run_with_fresh_db():
        fresh_db = SessionLocal()
        try:
            from app.db.models import User as UserModel
            fresh_user = fresh_db.query(UserModel).filter_by(id=user_id).first()
            service.run_briefing(fresh_db, fresh_user, "on_demand", target_date)
        finally:
            fresh_db.close()

    # Prevent duplicate concurrent runs
    from app.db.models import ModuleRun
    active = db.query(ModuleRun).filter_by(user_id=current_user.id, module_name="briefing", status="running").first()
    if active:
        return {"status": "already_running"}

    background_tasks.add_task(run_with_fresh_db)
    return {"status": "started"}


@router.get("/results")
def get_results(
    date_str: Optional[str] = Query(None, alias="date", description="YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target_date = date.fromisoformat(date_str) if date_str else None
    meetings = service.get_latest_results(db, current_user, target_date)
    return [
        {
            "id": m.id, "gcal_event_id": m.gcal_event_id, "title": m.title,
            "start_time": m.start_time, "end_time": m.end_time,
            "attendees": m.attendees, "pre_brief": m.pre_brief,
            "last_spoke": m.last_spoke, "dossier": m.dossier,
        }
        for m in meetings
    ]


class ResearchRequest(BaseModel):
    hints: str = ""

@router.post("/meetings/{meeting_id}/research")
def research_meeting(
    meeting_id: str,
    body: ResearchRequest = ResearchRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Re-generate a single meeting's brief using Exa search."""
    from app.db.models import Meeting
    from app.integrations.llm import generate_meeting_brief
    from app.modules.memory.vector_store import query_collection

    meeting = db.query(Meeting).filter_by(id=meeting_id, user_id=current_user.id).first()
    if not meeting:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Meeting not found")

    # Rebuild event dict from stored data
    event = {
        "id": meeting.gcal_event_id,
        "summary": meeting.title,
        "description": "",
        "start_dt": meeting.start_time,
        "end_dt": meeting.end_time,
        "duration_minutes": int((meeting.end_time - meeting.start_time).total_seconds() / 60) if meeting.start_time and meeting.end_time else 30,
        "attendees": meeting.attendees or [],
        "location": "",
    }

    last_spoke = meeting.last_spoke or []
    dossier = meeting.dossier or []

    email_history = []
    for a in (meeting.attendees or [])[:3]:
        name = a.get("displayName", a.get("email", ""))
        docs = query_collection("email_history", name, current_user.id, n_results=2)
        if docs:
            email_history.append({"person": name, "snippet": docs[0][:200]})

    from app.db.models import ActionItem
    open_loops = []
    for a in (meeting.attendees or [])[:3]:
        name = a.get("displayName", a.get("email", ""))
        items = db.query(ActionItem).filter(
            ActionItem.user_id == current_user.id,
            ActionItem.status == "open",
            ActionItem.title.ilike(f"%{name.split()[0]}%") if name else False,
        ).limit(3).all()
        for item in items:
            open_loops.append({"person": name, "item": item.title, "notes": item.notes or ""})

    brief = generate_meeting_brief(current_user.id, event, dossier, last_spoke, email_history, use_search=True, hints=body.hints, open_loops=open_loops)
    meeting.pre_brief = brief
    db.commit()
    return {"brief": brief}


@router.delete("/meetings/{meeting_id}")
def delete_meeting(
    meeting_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from app.db.models import Meeting
    from fastapi import HTTPException
    meeting = db.query(Meeting).filter_by(id=meeting_id, user_id=current_user.id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    db.delete(meeting)
    db.commit()
    return {"status": "deleted"}


@router.get("/status")
def get_status(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    run = service.get_last_run(db, current_user)
    return {"module": "briefing", "last_run_at": run.started_at if run else None, "last_run_status": run.status if run else None}
