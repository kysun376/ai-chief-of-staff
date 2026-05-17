from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.db.models import User
from app.modules.memory import service
from app.modules.memory.schemas import PreferenceUpdate, ContextResponse, PreferencesResponse

router = APIRouter(prefix="/memory", tags=["memory"])

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".docx"}
MAX_FILE_SIZE_MB = 20


@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    category: str = "document",
    current_user: User = Depends(get_current_user),
):
    from pathlib import Path
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, f"Unsupported file type '{ext}'. Allowed: {ALLOWED_EXTENSIONS}")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(400, f"File too large (max {MAX_FILE_SIZE_MB} MB)")

    chunks_stored = service.ingest_file(current_user, content, file.filename, category)
    return {"filename": file.filename, "chunks_stored": chunks_stored}


@router.post("/preferences")
def update_preferences(
    body: PreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = {k: v for k, v in body.model_dump().items() if v is not None}
    if not prefs:
        raise HTTPException(400, "No preferences provided")
    service.save_preferences(db, current_user, prefs)
    return {"saved": list(prefs.keys())}


@router.get("/preferences", response_model=PreferencesResponse)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return PreferencesResponse(
        preferences=service.get_preferences(db, current_user),
        uploaded_files=service.list_uploaded_files(current_user),
    )


@router.get("/context", response_model=ContextResponse)
def get_context(
    query: str = Query(..., min_length=1),
    current_user: User = Depends(get_current_user),
):
    ctx = service.get_context(current_user.id, query)
    return ContextResponse(context=ctx)
