"""Market Scan — Phase 5 implementation stub."""
from datetime import date, datetime
from sqlalchemy.orm import Session
from app.db.models import User, ModuleRun, SignalReport


def _start_run(db, user, run_type):
    run = ModuleRun(user_id=user.id, module_name="market_scan", run_type=run_type, status="running")
    db.add(run); db.commit(); db.refresh(run)
    return run


def _finish_run(db, run, status="success", error=None):
    run.status = status; run.error_msg = error; run.finished_at = datetime.utcnow()
    db.commit()


def run_market_scan(db: Session, user: User, run_type: str = "on_demand") -> dict:
    run = _start_run(db, user, run_type)
    try:
        result = _process_signals(db, user)
        _finish_run(db, run)
        return {"run_id": run.id, "status": "success", **result}
    except Exception as e:
        _finish_run(db, run, "error", str(e))
        raise


def _process_signals(db: Session, user: User) -> dict:
    import feedparser
    from app.db.models import SignalSource
    from app.integrations.llm import summarize_signals
    from app.integrations.tts import generate_audio_brief
    from app.config import get_settings

    settings = get_settings()
    sources = db.query(SignalSource).filter_by(user_id=user.id, active=True).all()
    raw_items = []

    for source in sources:
        url = _build_feed_url(source.platform, source.handle_or_url)
        if not url:
            continue
        feed = feedparser.parse(url)
        for entry in feed.entries[:5]:
            raw_items.append({
                "platform": source.platform,
                "source": source.handle_or_url,
                "title": entry.get("title", ""),
                "summary": entry.get("summary", "")[:500],
                "link": entry.get("link", ""),
            })

    if not raw_items:
        return {"signals": 0, "summary": "No signals found.", "audio_path": None}

    summary_text = summarize_signals(user.id, raw_items)

    audio_path = None
    audio_filename = f"{user.id}_{date.today()}.mp3"
    audio_full = f"{settings.audio_dir}/{audio_filename}"
    generate_audio_brief(summary_text, audio_full)
    audio_path = f"/audio/{audio_filename}"

    report = db.query(SignalReport).filter_by(user_id=user.id, report_date=date.today()).first()
    if report:
        report.summary_text = summary_text
        report.audio_path = audio_path
        report.raw_signals = raw_items
    else:
        db.add(SignalReport(
            user_id=user.id, report_date=date.today(),
            summary_text=summary_text, audio_path=audio_path, raw_signals=raw_items,
        ))
    db.commit()
    return {"signals": len(raw_items), "summary": summary_text, "audio_path": audio_path}


def _build_feed_url(platform: str, handle_or_url: str) -> str | None:
    if platform == "substack":
        handle = handle_or_url.rstrip("/")
        if "substack.com" not in handle:
            handle = f"https://{handle}.substack.com"
        return f"{handle}/feed"
    if platform == "twitter":
        handle = handle_or_url.lstrip("@")
        return f"https://nitter.privacydev.net/{handle}/rss"
    if platform == "rss":
        return handle_or_url
    return None


def get_latest_report(db: Session, user: User) -> SignalReport | None:
    return db.query(SignalReport).filter_by(user_id=user.id, report_date=date.today()).first()


def get_last_run(db: Session, user: User) -> ModuleRun | None:
    return db.query(ModuleRun).filter_by(user_id=user.id, module_name="market_scan").order_by(ModuleRun.started_at.desc()).first()
