import base64
import email as email_lib
from datetime import datetime, timedelta, timezone
from typing import Optional

from googleapiclient.discovery import build

from app.auth.service import get_google_credentials
from app.db.models import User


def _gmail_service(user: User):
    creds = get_google_credentials(user)
    return build("gmail", "v1", credentials=creds)


def _parse_message(msg: dict) -> dict:
    headers = {h["name"]: h["value"] for h in msg["payload"].get("headers", [])}
    subject = headers.get("Subject", "(no subject)")
    sender = headers.get("From", "")
    date_str = headers.get("Date", "")

    # Parse sender name + email
    sender_name = sender
    sender_email = sender
    if "<" in sender:
        parts = sender.split("<")
        sender_name = parts[0].strip().strip('"')
        sender_email = parts[1].rstrip(">").strip()

    # Parse date
    received_at = None
    try:
        from email.utils import parsedate_to_datetime
        received_at = parsedate_to_datetime(date_str)
    except Exception:
        pass

    # Extract body
    body = _extract_body(msg["payload"])

    return {
        "id": msg["id"],
        "subject": subject,
        "sender": sender_name,
        "sender_email": sender_email,
        "received_at": received_at,
        "body": body[:2000],  # cap to avoid huge prompts
        "thread_id": msg.get("threadId"),
    }


def _extract_body(payload: dict) -> str:
    if payload.get("body", {}).get("data"):
        return base64.urlsafe_b64decode(payload["body"]["data"]).decode("utf-8", errors="replace")
    for part in payload.get("parts", []):
        if part.get("mimeType") == "text/plain":
            data = part.get("body", {}).get("data", "")
            if data:
                return base64.urlsafe_b64decode(data).decode("utf-8", errors="replace")
    # fallback: try html part
    for part in payload.get("parts", []):
        if part.get("mimeType") == "text/html":
            data = part.get("body", {}).get("data", "")
            if data:
                raw = base64.urlsafe_b64decode(data).decode("utf-8", errors="replace")
                import re
                return re.sub(r"<[^>]+>", " ", raw)
    return ""


def fetch_unread_emails(user: User, max_results: int = 30) -> list[dict]:
    service = _gmail_service(user)
    resp = service.users().messages().list(
        userId="me", q="is:unread -in:spam -in:trash", maxResults=max_results
    ).execute()
    messages = resp.get("messages", [])

    result = []
    for m in messages:
        msg = service.users().messages().get(userId="me", id=m["id"], format="full").execute()
        result.append(_parse_message(msg))
    return result


def fetch_sent_emails(user: User, days: int = 90) -> list[dict]:
    service = _gmail_service(user)
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y/%m/%d")
    resp = service.users().messages().list(
        userId="me", q=f"in:sent after:{cutoff}", maxResults=200
    ).execute()
    messages = resp.get("messages", [])

    result = []
    for m in messages[:100]:  # cap at 100 to limit API calls
        msg = service.users().messages().get(userId="me", id=m["id"], format="full").execute()
        parsed = _parse_message(msg)
        parsed["date"] = str(parsed.get("received_at", ""))
        result.append(parsed)
    return result


def create_draft(user: User, to: str, subject: str, body: str) -> dict:
    service = _gmail_service(user)
    message = email_lib.message.EmailMessage()
    message["To"] = to
    message["Subject"] = f"Re: {subject}"
    message.set_content(body)
    raw = base64.urlsafe_b64encode(message.as_bytes()).decode()
    draft = service.users().drafts().create(userId="me", body={"message": {"raw": raw}}).execute()
    return {"draft_id": draft["id"]}


def fetch_sent_contact_frequency(user: User, days: int = 14) -> dict:
    """Returns {email_address: datetime_of_last_sent} for all contacts in Sent."""
    service = _gmail_service(user)
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y/%m/%d")
    resp = service.users().messages().list(userId="me", q=f"in:sent after:{cutoff}", maxResults=100).execute()
    messages = resp.get("messages", [])

    contacts: dict[str, datetime] = {}
    for m in messages:
        msg = service.users().messages().get(userId="me", id=m["id"], format="metadata",
                                              metadataHeaders=["To", "Date"]).execute()
        headers = {h["name"]: h["value"] for h in msg["payload"].get("headers", [])}
        to = headers.get("To", "")
        date_str = headers.get("Date", "")
        try:
            from email.utils import parsedate_to_datetime
            dt = parsedate_to_datetime(date_str)
            if "<" in to:
                addr = to.split("<")[1].rstrip(">").strip()
            else:
                addr = to.strip()
            if addr and (addr not in contacts or contacts[addr] < dt):
                contacts[addr] = dt
        except Exception:
            pass
    return contacts
