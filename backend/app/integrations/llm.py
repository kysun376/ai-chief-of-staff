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


_SEARCH_TOOL = {
    "name": "search_web",
    "description": (
        "Search the web for recent news, background, or context about a person, company, or topic. "
        "Use this to research attendees, their companies, industry news, or agenda topics. "
        "Make at most 1 search — choose the single most useful query."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "Specific search query. Include names, company names, or topics.",
            }
        },
        "required": ["query"],
    },
}


def _run_search_tool(query: str) -> str:
    from app.integrations.exa import search_news
    results = search_news(query, num_results=4)
    if not results:
        return "No results found."
    return "\n\n".join(f"**{r['title']}**\n{r['text'][:400]}" for r in results)


def generate_meeting_brief(
    user_id: str,
    event: dict,
    dossier: list[dict],
    last_spoke: list[dict],
    email_history: list[dict] | None = None,
    use_search: bool = False,
    hints: str = "",
    open_loops: list[dict] | None = None,
) -> str:
    pom = _pom_block(user_id, "meeting preparation priorities stakeholders")

    attendees = event.get("attendees", [])
    organizer = event.get("organizer")
    attendee_names = ", ".join(a.get("displayName", a.get("email", "")) for a in attendees)
    duration = event.get("duration_minutes", 0)
    description = (event.get("description") or "").strip()
    location = (event.get("location") or "").strip()

    last_spoke_text = "\n".join(
        f"- {ls['person']}: {ls['notes'][:300]}" for ls in last_spoke
    ) or "No prior meeting notes."

    email_text = ""
    if email_history:
        snippets = "\n".join(f"- {e['person']}: {e['snippet'][:200]}" for e in email_history[:5])
        email_text = f"\n\nRecent emails with attendees:\n{snippets}"

    loops_text = ""
    if open_loops:
        items = "\n".join(f"- {l['person']}: {l['item']}" + (f" ({l['notes'][:100]})" if l['notes'] else "") for l in open_loops)
        loops_text = f"\n\nOpen action items with attendees:\n{items}"

    system = [
        *pom,
        {
            "type": "text",
            "text": (
                "You are a world-class chief of staff preparing a pre-meeting brief. "
                "You have a search tool — use it silently to research attendees, companies, and agenda topics. "
                "Do NOT narrate your search process or output any text before the final brief. "
                "Your entire response must be ONLY the formatted brief in markdown, nothing else."
            ),
        },
    ]

    organizer_line = ""
    if organizer:
        org_name = organizer.get("displayName") or organizer.get("email", "")
        organizer_line = f"Organizer: {org_name}\n"

    large_group = len(attendees) > 6
    key_people_instruction = (
        "**Key People** — this is a large group meeting; focus on the organizer and any key decision-makers "
        "rather than listing every attendee. Mention the organizer by name first.\n"
        if large_group else
        "**Key People** — who's in the room and what's relevant about each (include internal attendees)\n"
    )

    prompt = (
        f"Meeting: {event.get('summary')}\n"
        f"Duration: {duration} min"
        + (f" | Location: {location}" if location else "")
        + "\n"
        + organizer_line
        + (f"Agenda:\n{description}\n\n" if description else "\n")
        + f"Attendees ({len(attendees)}): {attendee_names}\n\n"
        f"Prior meeting notes:\n{last_spoke_text}"
        + email_text
        + loops_text
        + (f"\n\nAdditional research focus: {hints}\n" if hints else "")
        + "\n\nSearch for context on the attendees, companies, and agenda topics, "
        "then write the brief with these sections:\n"
        "**Purpose** — what this meeting is about and what a good outcome looks like\n"
        + key_people_instruction
        + "**Agenda Suggestions** — 2-3 specific items to cover, ordered by priority given the context\n"
        "**Open Loops** — any unresolved action items or commitments with these people (omit section if none)\n"
        "**Questions to Ask** — 2-3 sharp questions based on your research\n\n"
        "Keep it readable in under 60 seconds."
    )

    if not use_search:
        import time
        for attempt in range(3):
            try:
                resp = _get_client().messages.create(
                    model=MODEL,
                    max_tokens=1000,
                    system=system,
                    messages=[{"role": "user", "content": prompt}],
                )
                return resp.content[0].text.strip()
            except Exception as e:
                if "rate_limit" in str(e).lower() and attempt < 2:
                    time.sleep(30)
                else:
                    raise

    # Agentic search mode — used when user clicks Research on a specific meeting
    # Step 1: collect research via tool calls
    client = _get_client()
    messages = [{"role": "user", "content": prompt}]
    collected_research = []
    for _ in range(3):
        resp = client.messages.create(
            model=MODEL,
            max_tokens=1500,
            system=system,
            tools=[_SEARCH_TOOL],
            messages=messages,
        )
        if resp.stop_reason == "end_turn":
            break
        if resp.stop_reason == "tool_use":
            messages.append({"role": "assistant", "content": resp.content})
            tool_results = []
            for block in resp.content:
                if block.type == "tool_use":
                    result = _run_search_tool(block.input.get("query", ""))
                    collected_research.append(f"Search: {block.input.get('query')}\n{result}")
                    tool_results.append({
                        "type": "tool_result",
                        "tool_use_id": block.id,
                        "content": result,
                    })
            messages.append({"role": "user", "content": tool_results})
        else:
            break

    # Step 2: write the brief in a clean call with no tools
    research_text = "\n\n---\n\n".join(collected_research) if collected_research else "No search results found."
    write_prompt = (
        f"{prompt}\n\nResearch findings:\n{research_text}\n\n"
        "Now write ONLY the pre-meeting brief. No preamble, no commentary."
    )
    write_resp = client.messages.create(
        model=MODEL,
        max_tokens=1000,
        system=[*pom, {"type": "text", "text": "Output ONLY the formatted brief. No preamble."}],
        messages=[{"role": "user", "content": write_prompt}],
    )
    return write_resp.content[0].text.strip()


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
