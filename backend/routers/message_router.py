import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import User, Document, Message, MessageRecipientType, HealthProfile, VitalLog
from schemas import (
    DocumentResponse, MessageCreateRequest, MessageResponse,
    HealthProfileResponse, VitalLogResponse,
)
from auth import require_patient

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
GCS_BUCKET = os.getenv("GCS_BUCKET", "")

router = APIRouter(prefix="/api/patient/me", tags=["messages"])


def _save_upload(content: bytes, filename: str, content_type: str) -> str:
    """Save to GCS in production, local filesystem in dev."""
    if GCS_BUCKET:
        from google.cloud import storage
        client = storage.Client()
        blob = client.bucket(GCS_BUCKET).blob(f"docs/{filename}")
        blob.upload_from_string(content, content_type=content_type)
        return f"https://storage.googleapis.com/{GCS_BUCKET}/docs/{filename}"
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    filepath = os.path.join(UPLOAD_DIR, filename)
    with open(filepath, "wb") as f:
        f.write(content)
    return f"/api/uploads/{filename}"



@router.get("/documents", response_model=list[DocumentResponse])
async def list_documents(
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(Document)
        .where(Document.patient_id == patient.id)
        .order_by(Document.created_at.desc())
    )
    return result.scalars().all()


@router.post("/documents", response_model=DocumentResponse)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(...),
    doc_type: str = Form("other"),
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    ext = os.path.splitext(file.filename or "file")[1] or ".pdf"
    filename = f"doc_{uuid.uuid4().hex[:12]}{ext}"
    content = await file.read()
    content_type = file.content_type or "application/octet-stream"
    file_url = _save_upload(content, filename, content_type)

    doc = Document(
        patient_id=patient.id,
        title=title,
        file_url=file_url,
        doc_type=doc_type,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    return doc


@router.delete("/documents/{doc_id}")
async def delete_document(
    doc_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(Document).where(
            Document.id == doc_id,
            Document.patient_id == patient.id,
        )
    )
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Try delete file
    filepath = os.path.join(UPLOAD_DIR, os.path.basename(doc.file_url))
    if os.path.exists(filepath):
        os.remove(filepath)

    await db.delete(doc)
    await db.commit()
    return {"message": "Document deleted"}


# ── Messages ──────────────────────────────────

@router.get("/messages", response_model=list[MessageResponse])
async def list_messages(
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(Message)
        .where(Message.sender_patient_id == patient.id)
        .order_by(Message.created_at.desc())
    )
    msgs = result.scalars().all()
    return [
        MessageResponse(
            id=m.id,
            sender_patient_id=m.sender_patient_id,
            recipient_type=m.recipient_type.value,
            recipient_user_id=m.recipient_user_id,
            recipient_name=m.recipient_name,
            recipient_email=m.recipient_email,
            subject=m.subject,
            body=m.body,
            document_ids=m.document_ids or [],
            include_health_profile=m.include_health_profile,
            include_vitals=m.include_vitals,
            created_at=m.created_at,
        )
        for m in msgs
    ]


@router.get("/inbox", response_model=list[MessageResponse])
async def get_inbox(
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    """Messages received by this patient (private messages from friends)."""
    result = await db.execute(
        select(Message)
        .where(Message.recipient_user_id == patient.id)
        .order_by(Message.created_at.desc())
    )
    msgs = result.scalars().all()
    return [
        MessageResponse(
            id=m.id,
            sender_patient_id=m.sender_patient_id,
            recipient_type=m.recipient_type.value,
            recipient_user_id=m.recipient_user_id,
            recipient_name=m.recipient_name,
            recipient_email=m.recipient_email,
            subject=m.subject,
            body=m.body,
            document_ids=m.document_ids or [],
            include_health_profile=m.include_health_profile,
            include_vitals=m.include_vitals,
            created_at=m.created_at,
        )
        for m in msgs
    ]


@router.post("/messages", response_model=MessageResponse)
async def send_message(
    req: MessageCreateRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    try:
        rtype = MessageRecipientType(req.recipient_type)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid recipient type")

    msg = Message(
        sender_patient_id=patient.id,
        recipient_type=rtype,
        recipient_user_id=req.recipient_user_id,
        recipient_name=req.recipient_name,
        recipient_email=req.recipient_email,
        subject=req.subject,
        body=req.body,
        document_ids=req.document_ids,
        include_health_profile=req.include_health_profile,
        include_vitals=req.include_vitals,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)

    return MessageResponse(
        id=msg.id,
        sender_patient_id=msg.sender_patient_id,
        recipient_type=msg.recipient_type.value,
        recipient_user_id=msg.recipient_user_id,
        recipient_name=msg.recipient_name,
        recipient_email=msg.recipient_email,
        subject=msg.subject,
        body=msg.body,
        document_ids=msg.document_ids or [],
        include_health_profile=msg.include_health_profile,
        include_vitals=msg.include_vitals,
        created_at=msg.created_at,
    )


# ── Inbox: view shared sender data ──────────────────

async def _get_received_message(msg_id: str, patient: User, db: AsyncSession) -> Message:
    """Helper: fetch a message that was sent TO the current patient."""
    result = await db.execute(
        select(Message).where(
            Message.id == msg_id,
            Message.recipient_user_id == patient.id,
        )
    )
    msg = result.scalar_one_or_none()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")
    return msg


@router.get("/inbox/{msg_id}/sender-health", response_model=HealthProfileResponse)
async def get_inbox_sender_health(
    msg_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    msg = await _get_received_message(msg_id, patient, db)
    if not msg.include_health_profile:
        raise HTTPException(status_code=403, detail="Health profile was not shared in this message")
    result = await db.execute(
        select(HealthProfile).where(HealthProfile.patient_id == msg.sender_patient_id)
    )
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Sender has no health profile")
    return profile


@router.get("/inbox/{msg_id}/sender-vitals", response_model=list[VitalLogResponse])
async def get_inbox_sender_vitals(
    msg_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    msg = await _get_received_message(msg_id, patient, db)
    if not msg.include_vitals:
        raise HTTPException(status_code=403, detail="Vitals were not shared in this message")
    result = await db.execute(
        select(VitalLog)
        .where(VitalLog.patient_id == msg.sender_patient_id)
        .order_by(VitalLog.recorded_at.desc())
        .limit(30)
    )
    return result.scalars().all()


@router.get("/inbox/{msg_id}/sender-documents", response_model=list[DocumentResponse])
async def get_inbox_sender_documents(
    msg_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    msg = await _get_received_message(msg_id, patient, db)
    doc_ids = msg.document_ids or []
    if not doc_ids:
        return []
    result = await db.execute(
        select(Document).where(Document.id.in_(doc_ids))
    )
    return result.scalars().all()
