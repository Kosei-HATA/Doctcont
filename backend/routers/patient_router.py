import secrets
import hashlib
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import User, MedicalRecord, ShareLink, AuditLog, RecordType, Friend
from schemas import (
    RecordResponse, ShareLinkCreateRequest, ShareLinkResponse,
    PatientNoteCreateRequest, PatientNoteUpdateRequest,
    AddFriendRequest, FriendResponse
)
from auth import require_patient

router = APIRouter(prefix="/api/patient", tags=["patient"])


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _build_record_response(r: MedicalRecord, doctor_name: str | None) -> RecordResponse:
    return RecordResponse(
        id=r.id, patient_id=r.patient_id, doctor_id=r.doctor_id,
        record_type=r.record_type.value if r.record_type else "doctor_record",
        title=r.title, body=r.body,
        image_url=r.image_url,
        hospital_name=r.hospital_name,
        hospital_address=r.hospital_address,
        department=r.department,
        created_at=r.created_at, updated_at=r.updated_at,
        doctor_name=doctor_name,
        is_doctor_authored=(r.record_type == RecordType.doctor_record),
    )


@router.get("/me/records", response_model=list[RecordResponse])
async def my_records(
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(MedicalRecord)
        .where(MedicalRecord.patient_id == patient.id)
        .order_by(MedicalRecord.created_at.desc())
    )
    records = result.scalars().all()

    out = []
    for r in records:
        doctor_name = None
        if r.doctor_id:
            doc_result = await db.execute(select(User).where(User.id == r.doctor_id))
            doc = doc_result.scalar_one_or_none()
            doctor_name = doc.display_name if doc else None
        out.append(_build_record_response(r, doctor_name))
    return out


# ── Patient Self-Records ──────────────────────

@router.post("/me/records", response_model=RecordResponse)
async def create_patient_note(
    req: PatientNoteCreateRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    record = MedicalRecord(
        patient_id=patient.id,
        doctor_id=None,
        record_type=RecordType.patient_note,
        title=req.title,
        body=req.body,
        image_url=req.image_url,
        hospital_name=req.hospital_name,
        hospital_address=req.hospital_address,
        department=req.department,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)

    return _build_record_response(record, None)


@router.put("/me/records/{record_id}", response_model=RecordResponse)
async def update_patient_note(
    record_id: str,
    req: PatientNoteUpdateRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(MedicalRecord).where(
            MedicalRecord.id == record_id,
            MedicalRecord.patient_id == patient.id,
            MedicalRecord.record_type == RecordType.patient_note,
        )
    )
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Patient note not found (only your own notes can be edited)")

    if req.title is not None:
        record.title = req.title
    if req.body is not None:
        record.body = req.body
    if req.image_url is not None:
        record.image_url = req.image_url
    if req.hospital_name is not None:
        record.hospital_name = req.hospital_name
    if req.hospital_address is not None:
        record.hospital_address = req.hospital_address
    if req.department is not None:
        record.department = req.department
    record.updated_at = datetime.utcnow()

    await db.commit()
    await db.refresh(record)
    return _build_record_response(record, None)


@router.delete("/me/records/{record_id}")
async def delete_patient_note(
    record_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(MedicalRecord).where(
            MedicalRecord.id == record_id,
            MedicalRecord.patient_id == patient.id,
            MedicalRecord.record_type == RecordType.patient_note,
        )
    )
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Patient note not found")

    await db.delete(record)
    await db.commit()
    return {"message": "Note deleted"}


# ── Share Links ───────────────────────────────

@router.post("/me/records/{record_id}/share", response_model=ShareLinkResponse)
async def create_share(
    record_id: str,
    req: ShareLinkCreateRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    # Verify record belongs to patient
    result = await db.execute(
        select(MedicalRecord).where(
            MedicalRecord.id == record_id,
            MedicalRecord.patient_id == patient.id,
        )
    )
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    raw_token = secrets.token_urlsafe(32)
    token_hash = _hash_token(raw_token)
    expires = datetime.utcnow() + timedelta(hours=req.expires_in_hours) if req.expires_in_hours else None

    link = ShareLink(
        record_id=record_id,
        patient_id=patient.id,
        token_hash=token_hash,
        expires_at=expires,
    )
    db.add(link)

    audit = AuditLog(
        actor_id=patient.id,
        action="create_share",
        resource_type="share_link",
        resource_id=link.id,
    )
    db.add(audit)

    await db.commit()
    await db.refresh(link)

    return ShareLinkResponse(
        id=link.id, record_id=link.record_id,
        token=raw_token,  # Return plain token only on creation
        expires_at=link.expires_at, created_at=link.created_at,
    )


@router.get("/me/shares", response_model=list[ShareLinkResponse])
async def list_shares(
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(ShareLink)
        .where(ShareLink.patient_id == patient.id)
        .order_by(ShareLink.created_at.desc())
    )
    links = result.scalars().all()
    return [
        ShareLinkResponse(
            id=l.id, record_id=l.record_id,
            expires_at=l.expires_at, created_at=l.created_at,
        )
        for l in links
    ]


@router.delete("/me/shares/{share_id}")
async def revoke_share(
    share_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(ShareLink).where(ShareLink.id == share_id, ShareLink.patient_id == patient.id)
    )
    link = result.scalar_one_or_none()
    if not link:
        raise HTTPException(status_code=404, detail="Share link not found")

    audit = AuditLog(
        actor_id=patient.id,
        action="revoke_share",
        resource_type="share_link",
        resource_id=link.id,
    )
    db.add(audit)

    await db.delete(link)
    await db.commit()
    return {"message": "Share link revoked"}


# ── Friends ───────────────────────────────────────

@router.get("/me/friends", response_model=list[FriendResponse])
async def list_friends(
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(Friend, User)
        .join(User, Friend.friend_id == User.id)
        .where(Friend.patient_id == patient.id)
        .order_by(Friend.created_at.desc())
    )
    friends = result.all()
    out = []
    for f, u in friends:
        out.append(
            FriendResponse(
                id=f.id,
                patient_id=f.patient_id,
                friend_id=f.friend_id,
                friend_display_name=u.display_name,
                friend_username=u.username,
                created_at=f.created_at,
            )
        )
    return out


@router.post("/me/friends", response_model=FriendResponse)
async def add_friend(
    req: AddFriendRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    # Find friend user
    user_result = await db.execute(select(User).where(User.username == req.username))
    friend_user = user_result.scalar_one_or_none()
    if not friend_user:
        raise HTTPException(status_code=404, detail="User not found")
    if friend_user.id == patient.id:
        raise HTTPException(status_code=400, detail="Cannot add yourself as a friend")

    # Check if already friends
    existing_result = await db.execute(
        select(Friend).where(Friend.patient_id == patient.id, Friend.friend_id == friend_user.id)
    )
    if existing_result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Already friends with this user")

    new_friend = Friend(
        patient_id=patient.id,
        friend_id=friend_user.id,
    )
    db.add(new_friend)
    await db.commit()
    await db.refresh(new_friend)

    return FriendResponse(
        id=new_friend.id,
        patient_id=new_friend.patient_id,
        friend_id=new_friend.friend_id,
        friend_display_name=friend_user.display_name,
        friend_username=friend_user.username,
        created_at=new_friend.created_at,
    )


@router.delete("/me/friends/{friend_id}")
async def remove_friend(
    friend_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(Friend).where(Friend.id == friend_id, Friend.patient_id == patient.id)
    )
    f = result.scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="Friend not found")

    await db.delete(f)
    await db.commit()
    return {"message": "Friend removed"}
