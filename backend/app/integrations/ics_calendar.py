"""ICS calendar fetcher — no OAuth needed.

Uses Google Calendar's 'Secret address in iCal format' to fetch today's events
without requiring Google OAuth setup.
"""
import httpx
from datetime import datetime, date, timezone
import icalendar
import recurring_ical_events


def fetch_todays_events_from_ics(ics_url: str, target_date: date | None = None) -> list[dict]:
    """Fetch and parse events from a secret ICS URL for a given date (defaults to today)."""
    response = httpx.get(ics_url, follow_redirects=True, timeout=15)
    response.raise_for_status()

    cal = icalendar.Calendar.from_ical(response.content)
    today = target_date or date.today()
    # Use naive datetimes so recurring_ical_events compares in local/event time,
    # not UTC — prevents timezone-aware events (e.g. 8am PDT) from being shifted
    # into the wrong day's results.
    start = datetime(today.year, today.month, today.day, 0, 0, 0)
    end = datetime(today.year, today.month, today.day, 23, 59, 59)

    events = recurring_ical_events.of(cal).between(start, end)

    result = []
    for event in events:
        start_dt = _to_datetime(event.get("DTSTART").dt)
        end_raw = event.get("DTEND")
        end_dt = _to_datetime(end_raw.dt) if end_raw else start_dt
        duration = max(int((end_dt - start_dt).total_seconds() / 60), 0)

        attendees = _parse_attendees(event)
        organizer = _parse_organizer(event)

        result.append({
            "id": str(event.get("UID", "")),
            "summary": str(event.get("SUMMARY", "Untitled")),
            "description": str(event.get("DESCRIPTION", "")),
            "start_dt": start_dt,
            "end_dt": end_dt,
            "duration_minutes": duration,
            "attendees": attendees,
            "organizer": organizer,
            "location": str(event.get("LOCATION", "")),
            "hangout_link": "",
        })

    return sorted(result, key=lambda e: e["start_dt"])


def _to_datetime(dt) -> datetime:
    """Normalise a date or datetime to a timezone-aware datetime."""
    if isinstance(dt, datetime):
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    # date only (all-day event)
    return datetime(dt.year, dt.month, dt.day, tzinfo=timezone.utc)


def _parse_organizer(event) -> dict | None:
    raw = event.get("ORGANIZER")
    if not raw:
        return None
    email = str(raw).replace("mailto:", "")
    cn = raw.params.get("CN", email) if hasattr(raw, "params") else email
    return {"email": email, "displayName": cn}


def _parse_attendees(event) -> list[dict]:
    raw = event.get("ATTENDEE")
    if not raw:
        return []
    if not isinstance(raw, list):
        raw = [raw]
    attendees = []
    for a in raw:
        email = str(a).replace("mailto:", "")
        cn = a.params.get("CN", email) if hasattr(a, "params") else email
        status = ""
        if hasattr(a, "params"):
            status = str(a.params.get("PARTSTAT", "")).lower()
        attendees.append({
            "email": email,
            "displayName": cn,
            "self": False,
            "responseStatus": status,
        })
    return attendees
