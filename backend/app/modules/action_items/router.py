from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional
from datetime import date, datetime

from app.database import get_db
from app.deps import get_current_user
from app.db.models import User
from app.modules.action_items import service

router = APIRouter(prefix="/modules/action-items", tags=["action_items"])


class CreateActionItem(BaseModel):
    title: str
    notes: str = ""
    due_date: Optional[date] = None
    priority: str = "medium"


class UpdateActionItem(BaseModel):
    title: Optional[str] = None
    notes: Optional[str] = None
    due_date: Optional[date] = None
    priority: Optional[str] = None
    status: Optional[str] = None


class BlockTimeRequest(BaseModel):
    duration_minutes: int = 30
    start_dt: Optional[datetime] = None


def _serialize(item):
    return {
        "id": item.id, "title": item.title, "notes": item.notes,
        "due_date": item.due_date, "priority": item.priority, "status": item.status,
        "source_module": item.source_module, "gcal_event_id": item.gcal_event_id,
        "apple_reminder_id": item.apple_reminder_id, "created_at": item.created_at,
    }


@router.get("/")
def list_items(status: str = "open", current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [_serialize(i) for i in service.list_action_items(db, current_user, status)]


@router.post("/")
def create_item(body: CreateActionItem, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = service.create_action_item(db, current_user, body.title, body.notes, body.due_date, body.priority, "manual")
    return _serialize(item)


@router.patch("/{item_id}")
def update_item(item_id: str, body: UpdateActionItem, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = service.update_action_item(db, current_user, item_id, **body.model_dump(exclude_none=True))
    if not item:
        raise HTTPException(404, "Action item not found")
    return _serialize(item)


@router.delete("/{item_id}")
def delete_item(item_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    deleted = service.delete_action_item(db, current_user, item_id)
    if not deleted:
        raise HTTPException(404, "Action item not found")
    return {"deleted": item_id}


@router.post("/{item_id}/block-time")
def block_time(item_id: str, body: BlockTimeRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.block_time_on_calendar(db, current_user, item_id, body.duration_minutes, body.start_dt)


@router.post("/{item_id}/sync-apple")
def sync_apple(item_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.sync_to_apple_reminders(db, current_user, item_id)
