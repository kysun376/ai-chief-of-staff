from datetime import datetime, timezone, timedelta
from googleapiclient.discovery import build
from app.auth.service import get_google_credentials
from app.db.models import User


def _cal_service(user: User):
    creds = get_google_credentials(user)
    return build("calendar", "v3", credentials=creds)


def _parse_event(event: dict) -> dict:
    start_raw = event.get("start", {})
    end_raw = event.get("end", {})

    start_dt = _parse_dt(start_raw)
    end_dt = _parse_dt(end_raw)
    duration = int((end_dt - start_dt).total_seconds() / 60) if start_dt and end_dt else 30

    attendees = []
    for a in event.get("attendees", []):
        attendees.append({
            "email": a.get("email", ""),
            "displayName": a.get("displayName", a.get("email", "")),
            "self": a.get("self", False),
            "responseStatus": a.get("responseStatus", ""),
        })

    return {
        "id": event["id"],
        "summary": event.get("summary", "Untitled"),
        "description": event.get("description", ""),
        "start_dt": start_dt,
        "end_dt": end_dt,
        "duration_minutes": duration,
        "attendees": attendees,
        "location": event.get("location", ""),
        "hangout_link": event.get("hangoutLink", ""),
    }


def _parse_dt(dt_raw: dict) -> datetime:
    if "dateTime" in dt_raw:
        return datetime.fromisoformat(dt_raw["dateTime"])
    if "date" in dt_raw:
        d = datetime.fromisoformat(dt_raw["date"])
        return d.replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc)


def fetch_todays_events(user: User) -> list[dict]:
    now = datetime.now(timezone.utc)
    day_end = now.replace(hour=23, minute=59, second=59)
    return fetch_events_range(user, now, day_end)


def fetch_events_range(user: User, start: datetime, end: datetime) -> list[dict]:
    service = _cal_service(user)
    resp = service.events().list(
        calendarId="primary",
        timeMin=start.isoformat(),
        timeMax=end.isoformat(),
        singleEvents=True,
        orderBy="startTime",
        maxResults=50,
    ).execute()
    return [_parse_event(e) for e in resp.get("items", [])]


def create_calendar_event(user: User, title: str, start: datetime, end: datetime, description: str = "") -> dict:
    service = _cal_service(user)
    body = {
        "summary": title,
        "description": description,
        "start": {"dateTime": start.isoformat(), "timeZone": user.timezone},
        "end": {"dateTime": end.isoformat(), "timeZone": user.timezone},
    }
    event = service.events().insert(calendarId="primary", body=body).execute()
    return {"id": event["id"], "link": event.get("htmlLink")}
