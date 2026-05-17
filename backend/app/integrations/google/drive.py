from googleapiclient.discovery import build
from app.auth.service import get_google_credentials
from app.db.models import User


def _drive_service(user: User):
    creds = get_google_credentials(user)
    return build("drive", "v3", credentials=creds)


def search_drive(user: User, query: str, max_results: int = 5) -> list[dict]:
    service = _drive_service(user)
    resp = service.files().list(
        q=f"fullText contains '{query}' and trashed=false",
        fields="files(id, name, mimeType, webViewLink, modifiedTime)",
        pageSize=max_results,
        orderBy="modifiedTime desc",
    ).execute()
    files = resp.get("files", [])
    return [
        {
            "id": f["id"],
            "name": f["name"],
            "mimeType": f["mimeType"],
            "link": f.get("webViewLink"),
            "modified": f.get("modifiedTime"),
        }
        for f in files
    ]
