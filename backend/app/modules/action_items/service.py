"""Action Items — Phase 4 implementation."""
import subprocess
from datetime import datetime, date, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from app.db.models import User, ActionItem
from app.config import get_settings

settings = get_settings()


def create_action_item(
    db: Session,
    user: User,
    title: str,
    notes: str = "",
    due_date: Optional[date] = None,
    priority: str = "medium",
    source_module: str = "manual",
) -> ActionItem:
    item = ActionItem(
        user_id=user.id,
        title=title,
        notes=notes,
        due_date=due_date,
        priority=priority,
        source_module=source_module,
    )
    db.add(item); db.commit(); db.refresh(item)
    return item


def list_action_items(db: Session, user: User, status: str = "open") -> list[ActionItem]:
    q = db.query(ActionItem).filter_by(user_id=user.id)
    if status != "all":
        q = q.filter_by(status=status)
    return q.order_by(ActionItem.created_at.desc()).all()


def update_action_item(db: Session, user: User, item_id: str, **kwargs) -> Optional[ActionItem]:
    item = db.query(ActionItem).filter_by(id=item_id, user_id=user.id).first()
    if not item:
        return None
    for k, v in kwargs.items():
        if hasattr(item, k) and v is not None:
            setattr(item, k, v)
    db.commit(); db.refresh(item)
    return item


def delete_action_item(db: Session, user: User, item_id: str) -> bool:
    item = db.query(ActionItem).filter_by(id=item_id, user_id=user.id).first()
    if not item:
        return False
    db.delete(item); db.commit()
    return True


def block_time_on_calendar(db: Session, user: User, item_id: str, duration_minutes: int = 30, start_dt: Optional[datetime] = None) -> dict:
    from app.integrations.google.calendar import create_calendar_event
    item = db.query(ActionItem).filter_by(id=item_id, user_id=user.id).first()
    if not item:
        return {"error": "Action item not found"}

    start = start_dt or (datetime.utcnow() + timedelta(hours=1))
    end = start + timedelta(minutes=duration_minutes)

    event = create_calendar_event(user, title=f"[Chief of Staff] {item.title}", start=start, end=end)
    item.gcal_event_id = event.get("id")
    db.commit()
    return {"gcal_event_id": item.gcal_event_id, "start": start.isoformat(), "end": end.isoformat()}


def sync_to_apple_reminders(db: Session, user: User, item_id: str) -> dict:
    item = db.query(ActionItem).filter_by(id=item_id, user_id=user.id).first()
    if not item:
        return {"error": "Action item not found"}

    # Escape single quotes for AppleScript
    safe_title = item.title.replace("'", "\\'")
    script = f'tell application "Reminders" to make new reminder with properties {{name:"{safe_title}"}}'
    try:
        result = subprocess.run(["osascript", "-e", script], capture_output=True, text=True, timeout=10)
        reminder_ref = result.stdout.strip()
        item.apple_reminder_id = reminder_ref or "synced"
        db.commit()
        return {"synced": True, "apple_reminder_id": item.apple_reminder_id}
    except FileNotFoundError:
        return {"error": "osascript not available (macOS only)"}
    except subprocess.TimeoutExpired:
        return {"error": "Apple Reminders sync timed out"}
