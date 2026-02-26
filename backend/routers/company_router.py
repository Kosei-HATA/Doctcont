from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import User, UserRole, Message, Document, HealthProfile, MedicalAppointment
from schemas import UserResponse, MessageResponse, DocumentResponse, HealthProfileResponse, AppointmentResponse
from auth import require_role
from typing import List

router = APIRouter(prefix="/api/company", tags=["company"])

require_company = require_role(UserRole.company)


@router.get("/users", response_model=list[UserResponse])
async def list_companies(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.role == UserRole.company, User.is_approved == True))
    return result.scalars().all()


@router.get("/messages")
async def get_company_messages(
    db: AsyncSession = Depends(get_db),
    company: User = Depends(require_company),
):
    result = await db.execute(
        select(Message)
        .where(Message.recipient_user_id == company.id)
        .order_by(Message.created_at.desc())
    )
    msgs = result.scalars().all()

    # Collect sender IDs and look up user info
    sender_ids = list({m.sender_patient_id for m in msgs})
    senders: dict[str, User] = {}
    if sender_ids:
        s_result = await db.execute(select(User).where(User.id.in_(sender_ids)))
        for u in s_result.scalars().all():
            senders[u.id] = u

    return [
        {
            "id": m.id,
            "sender_patient_id": m.sender_patient_id,
            "sender_display_name": senders[m.sender_patient_id].display_name if m.sender_patient_id in senders else None,
            "sender_real_name": senders[m.sender_patient_id].real_name if m.sender_patient_id in senders else None,
            "recipient_type": m.recipient_type.value,
            "recipient_user_id": m.recipient_user_id,
            "recipient_name": m.recipient_name,
            "recipient_email": m.recipient_email,
            "subject": m.subject,
            "body": m.body,
            "document_ids": m.document_ids or [],
            "include_health_profile": m.include_health_profile,
            "include_vitals": m.include_vitals,
            "created_at": m.created_at,
        }
        for m in msgs
    ]


@router.get("/documents", response_model=list[DocumentResponse])
async def get_documents_by_ids(
    ids: str = "",  # comma-separated document IDs
    db: AsyncSession = Depends(get_db),
    company: User = Depends(require_company),
):
    """Resolve document IDs from a received message into downloadable document metadata."""
    if not ids.strip():
        return []
    id_list = [i.strip() for i in ids.split(",") if i.strip()]
    if not id_list:
        return []
    result = await db.execute(
        select(Document).where(Document.id.in_(id_list))
    )
    return result.scalars().all()


@router.get("/messages/{message_id}/health-profile", response_model=HealthProfileResponse)
async def get_health_profile_from_message(
    message_id: str,
    db: AsyncSession = Depends(get_db),
    company: User = Depends(require_company),
):
    """Returns the sender's health profile for a received message that includes it."""
    msg_result = await db.execute(
        select(Message).where(
            Message.id == message_id,
            Message.recipient_user_id == company.id,
            Message.include_health_profile == True,
        )
    )
    msg = msg_result.scalar_one_or_none()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found or health profile not shared")

    hp_result = await db.execute(
        select(HealthProfile).where(HealthProfile.patient_id == msg.sender_patient_id)
    )
    profile = hp_result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Health profile not found")
    return profile


@router.get("/messages/{message_id}/appointments", response_model=list[AppointmentResponse])
async def get_appointments_from_message(
    message_id: str,
    db: AsyncSession = Depends(get_db),
    company: User = Depends(require_company),
):
    """Returns the sender's appointments for a received message that includes them."""
    msg_result = await db.execute(
        select(Message).where(
            Message.id == message_id,
            Message.recipient_user_id == company.id,
        )
    )
    msg = msg_result.scalar_one_or_none()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")

    appt_result = await db.execute(
        select(MedicalAppointment)
        .where(MedicalAppointment.patient_id == msg.sender_patient_id)
        .order_by(MedicalAppointment.start_date.asc())
    )
    return appt_result.scalars().all()
