"""All Claude API calls live here. POM context is injected via prompt caching."""
import anthropic
from app.config import get_settings
from app.modules.memory.vector_store import get_personal_context

settings = get_settings()
MODEL = "claude-sonnet-4-6"
_client: anthropic.Anthropic | None = None


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        if not settings.anthropic_api_key:
            raise RuntimeError("ANTHROPIC_API_KEY is not set. Add it to your .env file.")
        _client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    return _client


def _pom_block(user_id: str, query: str) -> list[dict]:
    """Returns a cached system content block with the user's Personal Operating Manual context."""
    ctx = get_personal_context(user_id, query)
    if not ctx:
        return []
    return [
        {
            "type": "text",
            "text": f"## Your Personal Operating Manual\n\n{ctx}",
            "cache_control": {"type": "ephemeral"},
        }
    ]


def triage_emails(user_id: str, emails: list[dict]) -> list[dict]:
    email_text = "\n\n---\n\n".join(
        f"ID: {e['id']}\nFrom: {e['sender']} <{e['sender_email']}>\nSubject: {e['subject']}\n\n{e['body'][:800]}"
        for e in emails
    )
    pom = _pom_block(user_id, "email communication style priorities")
    system = [
        *pom,
        {
            "type": "text",
            "text": (
                "You are an expert chief of staff. Triage each email by INTENT, not topic. "
                "For each email return a JSON object with fields: "
                "id (string), label (one of: urgent, important, respond_this_week, ignore), summary (1-2 sentences). "
                "Return a JSON array only, no other text."
            ),
        },
    ]

    resp = _get_client().messages.create(
        model=MODEL,
        max_tokens=2000,
        system=system,
        messages=[{"role": "user", "content": f"Triage these emails:\n\n{email_text}"}],
    )
    import json, re
    text = resp.content[0].text
    match = re.search(r"\[.*\]", text, re.DOTALL)
    if not match:
        return []
    triaged_map = {item["id"]: item for item in json.loads(match.group())}
    return [{**e, **triaged_map.get(e["id"], {"label": "ignore", "summary": ""})} for e in emails]


def generate_draft_reply(user_id: str, email: dict, similar_sent: list[str]) -> str:
    pom = _pom_block(user_id, "writing style email tone communication")
    examples = "\n\n---\n\n".join(similar_sent[:3]) if similar_sent else "No examples available."
    system = [
        *pom,
        {
            "type": "text",
            "text": (
                "You are drafting a reply email on behalf of the user. "
                "Match the tone, length, and style from the example sent emails. "
                "Do NOT use corporate jargon. Do NOT start with 'I hope this email finds you well.' "
                "Return only the email body text, no subject line."
            ),
        },
    ]
    prompt = (
        f"Email to reply to:\nFrom: {email['sender']}\nSubject: {email['subject']}\n\n{email['body'][:800]}\n\n"
        f"Examples of my sent emails for style reference:\n\n{examples}"
    )
    resp = _get_client().messages.create(
        model=MODEL, max_tokens=600, system=system,
        messages=[{"role": "user", "content": prompt}],
    )
    return resp.content[0].text.strip()


def generate_meeting_brief(user_id: str, event: dict, dossier: list[dict], last_spoke: list[dict]) -> str:
    pom = _pom_block(user_id, "meeting preparation priorities stakeholders")
    attendee_names = ", ".join(a.get("displayName", a.get("email", "")) for a in event.get("attendees", []))
    dossier_text = "\n".join(
        f"- {d['name']}: {', '.join(n['title'] for n in d.get('recent_news', [])[:2])}"
        for d in dossier
    ) or "No external dossier data."
    last_spoke_text = "\n".join(
        f"- {ls['person']}: {ls['notes'][:200]}"
        for ls in last_spoke
    ) or "No prior meeting notes found."

    system = [
        *pom,
        {"type": "text", "text": "You are a world-class chief of staff writing a pre-meeting brief. Be direct and concise. Focus on what matters for THIS meeting."},
    ]
    prompt = (
        f"Meeting: {event.get('summary')}\n"
        f"Attendees: {attendee_names}\n\n"
        f"Recent news about attendees:\n{dossier_text}\n\n"
        f"Last time we spoke (action items from prior meetings):\n{last_spoke_text}\n\n"
        "Write a 3-5 bullet pre-meeting brief."
    )
    resp = _get_client().messages.create(model=MODEL, max_tokens=400, system=system, messages=[{"role": "user", "content": prompt}])
    return resp.content[0].text.strip()


def summarize_signals(user_id: str, signals: list[dict]) -> str:
    pom = _pom_block(user_id, "interests priorities market trends")
    signal_text = "\n\n".join(
        f"[{s['platform']} / {s['source']}] {s['title']}\n{s['summary']}"
        for s in signals
    )
    system = [
        *pom,
        {"type": "text", "text": "You are curating a daily intelligence briefing. Prioritize signals relevant to the user's interests and goals. Bury generic macro-econ fluff. Group by theme. Be concise and opinionated about what matters."},
    ]
    resp = _get_client().messages.create(
        model=MODEL, max_tokens=800, system=system,
        messages=[{"role": "user", "content": f"Summarize and prioritize these signals:\n\n{signal_text}"}],
    )
    return resp.content[0].text.strip()


def generate_accountability_report(user_id: str, goals: list[str], events: list[dict], stale_contacts: list[str]) -> str:
    pom = _pom_block(user_id, "goals priorities productivity")
    goal_text = "\n".join(f"- {g}" for g in goals) or "No goals set."
    event_summary = "\n".join(f"- {e.get('summary', 'Event')} ({e.get('duration_minutes', 30)} min)" for e in events[:20])
    stale_text = ", ".join(stale_contacts[:10]) or "None"

    system = [
        *pom,
        {"type": "text", "text": "You are a brutally honest chief of staff delivering a weekly accountability report. Be direct. Call out misalignment between stated goals and actual calendar. Suggest 2-3 concrete actions."},
    ]
    prompt = (
        f"Stated goals:\n{goal_text}\n\n"
        f"Meetings this week:\n{event_summary}\n\n"
        f"Contacts not reached in 14+ days: {stale_text}\n\n"
        "Write a 200-word accountability report."
    )
    resp = _get_client().messages.create(model=MODEL, max_tokens=400, system=system, messages=[{"role": "user", "content": prompt}])
    return resp.content[0].text.strip()
