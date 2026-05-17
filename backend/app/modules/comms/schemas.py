from pydantic import BaseModel
from datetime import datetime, date
from typing import Optional


class TriagedEmail(BaseModel):
    id: str
    gmail_message_id: str
    subject: str
    sender: str
    sender_email: str
    received_at: Optional[datetime]
    label: str          # urgent, important, respond_this_week, ignore
    summary: str
    draft_reply: Optional[str]


class CommsRunResponse(BaseModel):
    run_id: str
    status: str
    emails_processed: int
    results: list[TriagedEmail] = []


class ModuleStatusResponse(BaseModel):
    module: str
    last_run_at: Optional[datetime]
    last_run_status: Optional[str]
    results_date: Optional[date]
