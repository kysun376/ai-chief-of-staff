"""Comms Management — Phase 2 implementation.
Stub functions are provided so the app starts. Full logic is implemented in Phase 2.
"""
from datetime import date
from sqlalchemy.orm import Session
from app.db.models import User, ModuleRun, EmailTriage
from app.db.models import ActionItem


def _start_run(db: Session, user: User, run_type: str) -> ModuleRun:
    run = ModuleRun(user_id=user.id, module_name="comms", run_type=run_type, status="running")
    db.add(run)
    db.commit()
    db.refresh(run)
    return run


def _finish_run(db: Session, run: ModuleRun, status: str = "success", error: str | None = None):
    from datetime import datetime
    run.status = status
    run.error_msg = error
    run.finished_at = datetime.utcnow()
    db.commit()


def run_comms(db: Session, user: User, run_type: str = "on_demand") -> dict:
    run = _start_run(db, user, run_type)
    try:
        results = _process_emails(db, user)
        _finish_run(db, run)
        return {"run_id": run.id, "status": "success", "emails_processed": len(results), "results": results}
    except Exception as e:
        _finish_run(db, run, "error", str(e))
        raise


def _process_emails(db: Session, user: User) -> list[dict]:
    from app.integrations.google.gmail import fetch_unread_emails, fetch_sent_emails, create_draft
    from app.integrations.llm import triage_emails, generate_draft_reply
    from app.modules.memory.vector_store import upsert_documents, query_collection

    # Fetch & embed sent mail for ghostwriter (incremental — only new ones)
    sent = fetch_sent_emails(user, days=90)
    if sent:
        docs = [f"Subject: {e['subject']}\n\n{e['body']}" for e in sent]
        ids = [f"{user.id}_sent_{e['id']}" for e in sent]
        metas = [{"user_id": user.id, "date": e["date"], "recipient_type": "sent"} for e in sent]
        upsert_documents("email_history", docs, metas, ids)

    # Fetch unread inbox
    emails = fetch_unread_emails(user, max_results=30)
    if not emails:
        return []

    # Triage all emails in one Claude call
    triaged = triage_emails(user.id, emails)

    results = []
    today = date.today()
    for item in triaged:
        # Generate draft for non-ignore emails
        draft = None
        if item["label"] != "ignore":
            similar_sent = query_collection("email_history", item["subject"] + " " + item["body"][:200], user.id, n_results=5)
            draft = generate_draft_reply(user.id, item, similar_sent)

        # Upsert into DB
        existing = db.query(EmailTriage).filter_by(
            user_id=user.id, gmail_message_id=item["id"]
        ).first()
        if not existing:
            row = EmailTriage(
                user_id=user.id,
                gmail_message_id=item["id"],
                subject=item["subject"],
                sender=item["sender"],
                sender_email=item["sender_email"],
                received_at=item.get("received_at"),
                label=item["label"],
                summary=item["summary"],
                draft_reply=draft,
                run_date=today,
            )
            db.add(row)

            # Auto-create action item for urgent/important
            if item["label"] in ("urgent", "important"):
                db.add(ActionItem(
                    user_id=user.id,
                    title=f"Respond to: {item['subject']}",
                    notes=f"From: {item['sender']}\n\n{item['summary']}",
                    priority="high" if item["label"] == "urgent" else "medium",
                    source_module="comms",
                ))

        item["draft_reply"] = draft
        results.append(item)

    db.commit()
    return results


def get_latest_results(db: Session, user: User) -> list[EmailTriage]:
    today = date.today()
    return (
        db.query(EmailTriage)
        .filter_by(user_id=user.id, run_date=today)
        .order_by(EmailTriage.received_at.desc())
        .all()
    )


def get_last_run(db: Session, user: User) -> ModuleRun | None:
    return (
        db.query(ModuleRun)
        .filter_by(user_id=user.id, module_name="comms")
        .order_by(ModuleRun.started_at.desc())
        .first()
    )
