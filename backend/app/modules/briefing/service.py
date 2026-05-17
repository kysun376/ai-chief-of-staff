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


def run_briefing(db: Session, user: User, run_type: str = "on_demand") -> dict:
    run = _start_run(db, user, run_type)
    try:
        results = _process_meetings(db, user)
        _finish_run(db, run)
        return {"run_id": run.id, "status": "success", "meetings_processed": len(results), "results": results}
    except Exception as e:
        _finish_run(db, run, "error", str(e))
        raise


def _process_meetings(db: Session, user: User) -> list[dict]:
    from app.integrations.google.calendar import fetch_todays_events
    from app.integrations.exa import generate_dossier
    from app.integrations.llm import generate_meeting_brief
    from app.modules.memory.vector_store import query_collection

    events = fetch_todays_events(user)
    results = []
    today = date.today()

    for event in events:
        attendees = event.get("attendees", [])
        external = [a for a in attendees if not a["email"].endswith(user.email.split("@")[1])]

        dossier = []
        for person in external[:3]:  # limit to 3 to save API calls
            d = generate_dossier(person.get("displayName", ""), person["email"].split("@")[1])
            dossier.append({**d, "email": person["email"]})

        last_spoke = []
        for a in attendees[:3]:
            docs = query_collection("meeting_transcripts", a.get("displayName", ""), user.id, n_results=3)
            if docs:
                last_spoke.append({"person": a.get("displayName"), "notes": docs[0][:500]})

        brief = generate_meeting_brief(user.id, event, dossier, last_spoke)

        existing = db.query(Meeting).filter_by(gcal_event_id=event["id"]).first()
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

            # Auto-create action items from last_spoke
            for ls in last_spoke:
                if ls.get("notes"):
                    db.add(ActionItem(
                        user_id=user.id,
                        title=f"Follow up with {ls['person']}",
                        notes=ls["notes"],
                        priority="medium",
                        source_module="briefing",
                    ))

        results.append({"event_id": event["id"], "title": event.get("summary"), "brief": brief})

    db.commit()
    return results


def get_latest_results(db: Session, user: User) -> list[Meeting]:
    today = date.today()
    return db.query(Meeting).filter_by(user_id=user.id, run_date=today).order_by(Meeting.start_time).all()


def get_last_run(db: Session, user: User) -> ModuleRun | None:
    return db.query(ModuleRun).filter_by(user_id=user.id, module_name="briefing").order_by(ModuleRun.started_at.desc()).first()
