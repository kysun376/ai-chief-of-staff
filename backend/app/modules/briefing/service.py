"""Briefing Room — Phase 3 implementation stub."""
from datetime import date, datetime
from sqlalchemy.orm import Session
from app.db.models import User, ModuleRun, Meeting, ActionItem


def _start_run(db, user, run_type):
    run = ModuleRun(user_id=user.id, module_name="briefing", run_type=run_type, status="running")
    db.add(run); db.commit(); db.refresh(run)
    return run


def _finish_run(db, run, status="success", error=None):
    run.status = status; run.error_msg = error; run.finished_at = datetime.utcnow()
    db.commit()


def run_briefing(db: Session, user: User, run_type: str = "on_demand", target_date: date | None = None) -> dict:
    run = _start_run(db, user, run_type)
    try:
        results = _process_meetings(db, user, target_date=target_date)
        _finish_run(db, run)
        return {"run_id": run.id, "status": "success", "meetings_processed": len(results), "results": results}
    except Exception as e:
        _finish_run(db, run, "error", str(e))
        raise


def _process_meetings(db: Session, user: User, target_date: date | None = None) -> list[dict]:
    from app.db.models import UserPreference
    from app.integrations.exa import generate_dossier
    from app.integrations.llm import generate_meeting_brief
    from app.modules.memory.vector_store import query_collection

    run_date = target_date or date.today()

    ics_pref = db.query(UserPreference).filter_by(user_id=user.id, pref_key="calendar_ics_url").first()
    if ics_pref and ics_pref.pref_value:
        from app.integrations.ics_calendar import fetch_todays_events_from_ics
        events = fetch_todays_events_from_ics(ics_pref.pref_value, target_date=run_date)
        print(f"[briefing] ICS fetch for {run_date}: {len(events)} events found")
        for e in events:
            print(f"  - {e.get('summary')} at {e.get('start_dt')}")
    else:
        from app.integrations.google.calendar import fetch_todays_events
        events = fetch_todays_events(user)
    results = []
    today = run_date

    # Remove any stale meetings for this date that are no longer in the ICS
    current_ids = {e["id"] for e in events}
    stale = db.query(Meeting).filter(
        Meeting.user_id == user.id,
        Meeting.run_date == today,
        ~Meeting.gcal_event_id.in_(current_ids),
    ).all()
    for s in stale:
        db.delete(s)
    if stale:
        db.commit()
        print(f"[briefing] Removed {len(stale)} stale meeting(s) for {today}")

    import time

    for event in events:
        attendees = event.get("attendees", [])
        has_attendees = len(attendees) >= 2

        existing = db.query(Meeting).filter_by(gcal_event_id=event["id"], run_date=today).first()

        # Already saved and briefed — skip
        if existing and existing.pre_brief:
            results.append({"event_id": event["id"], "title": event.get("summary"), "brief": existing.pre_brief})
            continue

        dossier = []
        last_spoke = []
        email_history = []

        open_loops = []

        if has_attendees:
            # Research all attendees (internal and external)
            for person in attendees[:3]:
                domain = person["email"].split("@")[1]
                d = generate_dossier(person.get("displayName", ""), domain)
                dossier.append({**d, "email": person["email"]})

            for a in attendees[:3]:
                docs = query_collection("meeting_transcripts", a.get("displayName", ""), user.id, n_results=3)
                if docs:
                    last_spoke.append({"person": a.get("displayName"), "notes": docs[0][:500]})

            for a in attendees[:3]:
                name = a.get("displayName", a.get("email", ""))
                email_addr = a.get("email", "")
                docs = query_collection("email_history", f"{name} {email_addr}", user.id, n_results=2)
                if docs:
                    email_history.append({"person": name, "snippet": docs[0][:200]})

            # Open loops: unresolved action items linked to each attendee
            for a in attendees[:3]:
                name = a.get("displayName", a.get("email", ""))
                items = db.query(ActionItem).filter(
                    ActionItem.user_id == user.id,
                    ActionItem.status == "open",
                    ActionItem.title.ilike(f"%{name.split()[0]}%") if name else False,
                ).limit(3).all()
                for item in items:
                    open_loops.append({"person": name, "item": item.title, "notes": item.notes or ""})

        time.sleep(20)  # rate limit = 5/min on free tier
        brief = generate_meeting_brief(user.id, event, dossier, last_spoke, email_history, open_loops=open_loops)

        if existing:
            existing.pre_brief = brief
            existing.dossier = dossier
            existing.last_spoke = last_spoke
        else:
            meeting = Meeting(
                user_id=user.id,
                gcal_event_id=event["id"],
                title=event.get("summary", "Untitled"),
                start_time=event.get("start_dt"),
                end_time=event.get("end_dt"),
                attendees=attendees,
                pre_brief=brief,
                last_spoke=last_spoke,
                dossier=dossier,
                run_date=today,
            )
            db.add(meeting)

            for ls in last_spoke:
                if ls.get("notes"):
                    db.add(ActionItem(
                        user_id=user.id,
                        title=f"Follow up with {ls['person']}",
                        notes=ls["notes"],
                        priority="medium",
                        source_module="briefing",
                    ))

        try:
            db.commit()
        except Exception:
            db.rollback()
            # Another concurrent run already inserted this meeting — just update it
            existing = db.query(Meeting).filter_by(gcal_event_id=event["id"], run_date=today).first()
            if existing:
                existing.pre_brief = brief
                existing.dossier = dossier
                existing.last_spoke = last_spoke
                db.commit()
        results.append({"event_id": event["id"], "title": event.get("summary"), "brief": brief})

    return results


def get_latest_results(db: Session, user: User, target_date: date | None = None) -> list[Meeting]:
    run_date = target_date or date.today()
    return db.query(Meeting).filter_by(user_id=user.id, run_date=run_date).order_by(Meeting.start_time).all()


def get_last_run(db: Session, user: User) -> ModuleRun | None:
    return db.query(ModuleRun).filter_by(user_id=user.id, module_name="briefing").order_by(ModuleRun.started_at.desc()).first()
