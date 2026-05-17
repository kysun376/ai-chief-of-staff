from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import get_current_user
from app.db.models import User, SignalSource
from app.modules.market_scan import service

router = APIRouter(prefix="/modules/market-scan", tags=["market_scan"])


@router.post("/run")
def run_market_scan(background_tasks: BackgroundTasks, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    background_tasks.add_task(service.run_market_scan, db, current_user, "on_demand")
    return {"status": "started"}


@router.get("/results")
def get_results(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    report = service.get_latest_report(db, current_user)
    if not report:
        return {"report": None}
    return {
        "report": {
            "id": report.id, "report_date": report.report_date,
            "summary_text": report.summary_text, "audio_path": report.audio_path,
            "raw_signals": report.raw_signals,
        }
    }


@router.get("/status")
def get_status(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    run = service.get_last_run(db, current_user)
    return {"module": "market_scan", "last_run_at": run.started_at if run else None, "last_run_status": run.status if run else None}


@router.get("/sources")
def list_sources(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sources = db.query(SignalSource).filter_by(user_id=current_user.id).all()
    return [{"id": s.id, "platform": s.platform, "handle_or_url": s.handle_or_url, "display_name": s.display_name, "active": s.active} for s in sources]


@router.post("/sources")
def add_source(
    platform: str,
    handle_or_url: str,
    display_name: str = "",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    source = SignalSource(user_id=current_user.id, platform=platform, handle_or_url=handle_or_url, display_name=display_name)
    db.add(source); db.commit(); db.refresh(source)
    return {"id": source.id, "platform": source.platform}


@router.delete("/sources/{source_id}")
def delete_source(source_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    source = db.query(SignalSource).filter_by(id=source_id, user_id=current_user.id).first()
    if source:
        db.delete(source); db.commit()
    return {"deleted": source_id}
