from pydantic import BaseModel
from typing import Any


class PreferenceUpdate(BaseModel):
    working_hours: str | None = None
    hated_phrases: str | None = None
    communication_style: str | None = None
    stakeholders: str | None = None
    goals: str | None = None
    no_go_times: str | None = None


class ContextResponse(BaseModel):
    context: str


class PreferencesResponse(BaseModel):
    preferences: dict[str, Any]
    uploaded_files: list[str]
