import random
import string
from datetime import datetime, timedelta
from typing import Optional

from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import User, OtpCode, ScheduleConfig

settings = get_settings()

DEFAULT_SCHEDULES = [
    {"module_name": "comms",       "cron_hour": 7, "cron_minute": 0, "cron_day_of_week": "*"},
    {"module_name": "briefing",    "cron_hour": 7, "cron_minute": 0, "cron_day_of_week": "*"},
    {"module_name": "market_scan", "cron_hour": 7, "cron_minute": 0, "cron_day_of_week": "*"},
    {"module_name": "goal_setting","cron_hour": 7, "cron_minute": 0, "cron_day_of_week": "mon"},
]


# ── OTP ──────────────────────────────────────────────────────────────────────

def generate_otp() -> str:
    return "".join(random.choices(string.digits, k=6))


def create_otp(db: Session, email: str) -> str:
    """Generate a fresh OTP, invalidate any prior ones for this email, return the code."""
    # Mark old codes as used so only one is valid at a time
    db.query(OtpCode).filter_by(email=email, used=False).update({"used": True})

    code = generate_otp()
    expires_at = datetime.utcnow() + timedelta(minutes=settings.otp_expire_minutes)
    otp = OtpCode(email=email, code=code, expires_at=expires_at)
    db.add(otp)
    db.commit()
    return code


def verify_otp(db: Session, email: str, code: str) -> bool:
    """Return True and mark used if code is valid and unexpired."""
    otp = (
        db.query(OtpCode)
        .filter_by(email=email, code=code, used=False)
        .order_by(OtpCode.created_at.desc())
        .first()
    )
    if not otp:
        return False
    if datetime.utcnow() > otp.expires_at:
        return False
    otp.used = True
    db.commit()
    return True


# ── User ─────────────────────────────────────────────────────────────────────

def get_or_create_user(db: Session, email: str) -> User:
    user = db.query(User).filter_by(email=email).first()
    if not user:
        user = User(email=email)
        db.add(user)
        db.flush()
        _seed_schedules(db, user.id)
        db.commit()
        db.refresh(user)
    else:
        user.last_active = datetime.utcnow()
        db.commit()
    return user


def _seed_schedules(db: Session, user_id: str):
    for cfg in DEFAULT_SCHEDULES:
        db.add(ScheduleConfig(user_id=user_id, **cfg))


# ── JWT ───────────────────────────────────────────────────────────────────────

def create_jwt(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.utcnow() + timedelta(minutes=settings.jwt_expire_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_jwt(token: str) -> Optional[str]:
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        return payload.get("sub")
    except JWTError:
        return None


# ── Google (deferred to Chunk 4) ──────────────────────────────────────────────

def get_google_credentials(user):
    """Placeholder — Google OAuth is wired up in Chunk 4."""
    raise NotImplementedError(
        "Google integration is not yet configured. "
        "Complete the OAuth setup in Chunk 4 to enable Gmail, Calendar, and Drive."
    )
