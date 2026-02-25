import hashlib
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import ShareLink, MedicalRecord, User, AuditLog, RecordType
from schemas import SharedRecordResponse

router = APIRouter(prefix="/api/shared", tags=["shared"])


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


@router.get("/{token}", response_model=SharedRecordResponse)
async def view_shared_record(
    token: str,
    db: AsyncSession = Depends(get_db),
):
    token_hash = _hash_token(token)

    result = await db.execute(
        select(ShareLink).where(ShareLink.token_hash == token_hash)
    )
    link = result.scalar_one_or_none()
    if not link:
        raise HTTPException(status_code=404, detail="Share link not found or expired")

    # Check expiry
    if link.expires_at and link.expires_at < datetime.utcnow():
        raise HTTPException(status_code=410, detail="Share link has expired")

    # Get record
    result = await db.execute(select(MedicalRecord).where(MedicalRecord.id == link.record_id))
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    # Get doctor name + badge
    doctor_name = None
    is_verified = False
    doctor_badge = False
    if record.doctor_id:
        result = await db.execute(select(User).where(User.id == record.doctor_id))
        doctor = result.scalar_one_or_none()
        if doctor:
            doctor_name = doctor.display_name
            is_verified = True
            doctor_badge = True

    # Audit log
    audit = AuditLog(
        actor_id=None,  # anonymous viewer
        action="view_shared_record",
        resource_type="medical_record",
        resource_id=record.id,
        detail=f"Accessed via share link {link.id}",
    )
    db.add(audit)
    await db.commit()

    return SharedRecordResponse(
        title=record.title,
        body=record.body,
        doctor_name=doctor_name,
        created_at=record.created_at,
        is_verified=is_verified,
        doctor_badge=doctor_badge,
        image_url=record.image_url,
        hospital_name=record.hospital_name,
        hospital_address=record.hospital_address,
        department=record.department,
        record_type=record.record_type.value if record.record_type else "doctor_record",
    )
