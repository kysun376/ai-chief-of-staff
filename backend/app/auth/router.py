from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.db.models import User
from app.auth import service

router = APIRouter(prefix="/auth", tags=["auth"])


class RequestOtpBody(BaseModel):
    email: EmailStr


class VerifyOtpBody(BaseModel):
    email: EmailStr
    code: str


@router.post("/request-otp")
def request_otp(body: RequestOtpBody, db: Session = Depends(get_db)):
    """Generate a 6-digit OTP and print it to the terminal (local dev)."""
    code = service.create_otp(db, body.email)

    # ── Local dev: print to terminal instead of sending email ──
    print(f"\n{'='*40}")
    print(f"  OTP for {body.email}: {code}")
    print(f"  (expires in 10 minutes)")
    print(f"{'='*40}\n")

    return {"message": "Code sent — check the terminal running the backend."}


@router.post("/verify-otp")
def verify_otp(body: VerifyOtpBody, db: Session = Depends(get_db)):
    """Verify the OTP and return a JWT on success."""
    valid = service.verify_otp(db, body.email, body.code)
    if not valid:
        raise HTTPException(status_code=400, detail="Invalid or expired code.")

    user = service.get_or_create_user(db, body.email)
    token = service.create_jwt(user.id)

    # Kick off scheduler for this user
    from app.scheduler.runner import rebuild_schedule
    rebuild_schedule(user.id)

    return {"token": token}


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "name": current_user.name,
        "timezone": current_user.timezone,
    }
