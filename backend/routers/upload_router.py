import os
import uuid
from fastapi import APIRouter, UploadFile, File, HTTPException
from schemas import UploadResponse

router = APIRouter(prefix="/api/upload", tags=["uploads"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
GCS_BUCKET = os.getenv("GCS_BUCKET", "")  # set in Cloud Run env

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
MAX_SIZE = 5 * 1024 * 1024  # 5 MB


def _upload_to_gcs(content: bytes, filename: str, content_type: str) -> str:
    from google.cloud import storage
    client = storage.Client()
    bucket = client.bucket(GCS_BUCKET)
    blob = bucket.blob(filename)
    blob.upload_from_string(content, content_type=content_type)
    return f"https://storage.googleapis.com/{GCS_BUCKET}/{filename}"


def _upload_to_local(content: bytes, filename: str) -> str:
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    filepath = os.path.join(UPLOAD_DIR, filename)
    with open(filepath, "wb") as f:
        f.write(content)
    return f"/api/uploads/{filename}"


@router.post("", response_model=UploadResponse)
async def upload_file(file: UploadFile = File(...)):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 5MB)")

    filename = f"{uuid.uuid4().hex}{ext}"
    content_type = file.content_type or "application/octet-stream"

    if GCS_BUCKET:
        url = _upload_to_gcs(content, filename, content_type)
    else:
        url = _upload_to_local(content, filename)

    return UploadResponse(url=url, filename=filename)
