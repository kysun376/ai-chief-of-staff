from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.db.models import User
from app.modules.comms import service

router = APIRouter(prefix="/modules/comms", tags=["comms"])


@router.post("/run")
def run_comms(
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    background_tasks.add_task(service.run_comms, db, current_user, "on_demand")
    return {"status": "started", "message": "Comms run initiated"}


@router.get("/results")
def get_results(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    emails = service.get_latest_results(db, current_user)
    return [
        {
            "id": e.id,
            "gmail_message_id": e.gmail_message_id,
            "subject": e.subject,
            "sender": e.sender,
            "sender_email": e.sender_email,
            "received_at": e.received_at,
            "label": e.label,
            "summary": e.summary,
            "draft_reply": e.draft_reply,
        }
        for e in emails
    ]


@router.get("/status")
def get_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    run = service.get_last_run(db, current_user)
    return {
        "module": "comms",
        "last_run_at": run.started_at if run else None,
        "last_run_status": run.status if run else None,
    }
