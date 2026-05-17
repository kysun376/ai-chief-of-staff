"""Scheduled job entry points — one per module, each accepts user_id."""
import logging

logger = logging.getLogger(__name__)


def run_comms_for_user(user_id: str):
    from app.database import SessionLocal
    from app.db.models import User
    from app.modules.comms.service import run_comms

    with SessionLocal() as db:
        user = db.query(User).filter_by(id=user_id).first()
        if user:
            run_comms(db, user, run_type="scheduled")


def run_briefing_for_user(user_id: str):
    from app.database import SessionLocal
    from app.db.models import User
    from app.modules.briefing.service import run_briefing

    with SessionLocal() as db:
        user = db.query(User).filter_by(id=user_id).first()
        if user:
            run_briefing(db, user, run_type="scheduled")


def run_market_scan_for_user(user_id: str):
    from app.database import SessionLocal
    from app.db.models import User
    from app.modules.market_scan.service import run_market_scan

    with SessionLocal() as db:
        user = db.query(User).filter_by(id=user_id).first()
        if user:
            run_market_scan(db, user, run_type="scheduled")


def run_goal_setting_for_user(user_id: str):
    from app.database import SessionLocal
    from app.db.models import User
    from app.modules.goal_setting.service import run_goal_setting

    with SessionLocal() as db:
        user = db.query(User).filter_by(id=user_id).first()
        if user:
            run_goal_setting(db, user, run_type="scheduled")
