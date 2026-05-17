import os
import uuid
from pathlib import Path
from typing import Optional

from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import User, UserPreference
from app.modules.memory.vector_store import upsert_documents, get_personal_context

settings = get_settings()

CHUNK_SIZE = 500        # tokens approx (we use chars / 4 as rough estimate)
CHUNK_OVERLAP = 50


def _chunk_text(text: str, chunk_chars: int = CHUNK_SIZE * 4, overlap_chars: int = CHUNK_OVERLAP * 4) -> list[str]:
    chunks = []
    start = 0
    while start < len(text):
        end = min(start + chunk_chars, len(text))
        chunks.append(text[start:end].strip())
        start += chunk_chars - overlap_chars
    return [c for c in chunks if c]


def _extract_text(file_bytes: bytes, filename: str) -> str:
    ext = Path(filename).suffix.lower()
    if ext == ".txt":
        return file_bytes.decode("utf-8", errors="replace")

    if ext == ".pdf":
        import io
        from PyPDF2 import PdfReader
        reader = PdfReader(io.BytesIO(file_bytes))
        return "\n".join(page.extract_text() or "" for page in reader.pages)

    if ext in (".docx",):
        import io
        from docx import Document
        doc = Document(io.BytesIO(file_bytes))
        return "\n".join(p.text for p in doc.paragraphs)

    return file_bytes.decode("utf-8", errors="replace")


def ingest_file(user: User, file_bytes: bytes, filename: str, category: str = "document") -> int:
    text = _extract_text(file_bytes, filename)
    chunks = _chunk_text(text)
    if not chunks:
        return 0

    ids = [f"{user.id}_{filename}_{i}" for i in range(len(chunks))]
    metadatas = [
        {"user_id": user.id, "filename": filename, "category": category, "chunk_index": i}
        for i in range(len(chunks))
    ]

    # Save file to disk
    user_upload_dir = os.path.join(settings.upload_dir, user.id)
    os.makedirs(user_upload_dir, exist_ok=True)
    with open(os.path.join(user_upload_dir, filename), "wb") as f:
        f.write(file_bytes)

    upsert_documents("personal_operating_manual", chunks, metadatas, ids)
    return len(chunks)


def save_preferences(db: Session, user: User, preferences: dict):
    """Save/update key-value preferences and embed them into POM."""
    chunks = []
    ids = []
    metadatas = []

    for key, value in preferences.items():
        # Upsert into DB
        pref = db.query(UserPreference).filter_by(user_id=user.id, pref_key=key).first()
        if pref:
            pref.pref_value = value
        else:
            db.add(UserPreference(user_id=user.id, pref_key=key, pref_value=value))

        # Embed the preference as natural-language sentence
        text = _pref_to_text(key, value)
        chunks.append(text)
        ids.append(f"{user.id}_pref_{key}")
        metadatas.append({"user_id": user.id, "category": "preference", "pref_key": key})

    db.commit()
    if chunks:
        upsert_documents("personal_operating_manual", chunks, metadatas, ids)


def _pref_to_text(key: str, value) -> str:
    mapping = {
        "working_hours": f"Working hours: {value}. Do not suggest meetings or tasks outside these hours.",
        "hated_phrases": f"Never use these phrases in any drafted communication: {value}.",
        "communication_style": f"Communication style preference: {value}.",
        "stakeholders": f"Key stakeholders and their importance: {value}.",
        "goals": f"Current priorities and goals: {value}.",
        "no_go_times": f"No-go times (never schedule during): {value}.",
    }
    return mapping.get(key, f"{key}: {value}")


def get_context(user_id: str, query: str) -> str:
    return get_personal_context(user_id, query)


def list_uploaded_files(user: User) -> list[str]:
    user_upload_dir = os.path.join(settings.upload_dir, user.id)
    if not os.path.exists(user_upload_dir):
        return []
    return os.listdir(user_upload_dir)


def get_preferences(db: Session, user: User) -> dict:
    prefs = db.query(UserPreference).filter_by(user_id=user.id).all()
    return {p.pref_key: p.pref_value for p in prefs}
