import secrets
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import User, MedicalAppointment, AppointmentType
from schemas import AppointmentCreateRequest, AppointmentUpdateRequest, AppointmentResponse
from auth import require_patient

router = APIRouter(prefix="/api/patient/me", tags=["appointments"])
public_router = APIRouter(prefix="/api/shared", tags=["shared"])


# ── 自分の予定一覧 ────────────────────────────────────────

@router.get("/appointments", response_model=list[AppointmentResponse])
async def list_appointments(
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(MedicalAppointment)
        .where(MedicalAppointment.patient_id == patient.id)
        .order_by(MedicalAppointment.start_date.asc())
    )
    return result.scalars().all()


# ── 予定の作成 ───────────────────────────────────────────

@router.post("/appointments", response_model=AppointmentResponse)
async def create_appointment(
    req: AppointmentCreateRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    try:
        event_type = AppointmentType(req.event_type)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid event_type")

    appt = MedicalAppointment(
        patient_id=patient.id,
        title=req.title,
        event_type=event_type,
        start_date=req.start_date,
        end_date=req.end_date,
        hospital_name=req.hospital_name,
        department=req.department,
        notes=req.notes,
    )
    db.add(appt)
    await db.commit()
    await db.refresh(appt)
    return appt


# ── 予定の更新 ───────────────────────────────────────────

@router.put("/appointments/{appt_id}", response_model=AppointmentResponse)
async def update_appointment(
    appt_id: str,
    req: AppointmentUpdateRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(MedicalAppointment).where(
            MedicalAppointment.id == appt_id,
            MedicalAppointment.patient_id == patient.id,
        )
    )
    appt = result.scalar_one_or_none()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")

    if req.title is not None:
        appt.title = req.title
    if req.event_type is not None:
        try:
            appt.event_type = AppointmentType(req.event_type)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid event_type")
    if req.start_date is not None:
        appt.start_date = req.start_date
    if req.end_date is not None:
        appt.end_date = req.end_date
    if req.hospital_name is not None:
        appt.hospital_name = req.hospital_name
    if req.department is not None:
        appt.department = req.department
    if req.notes is not None:
        appt.notes = req.notes
    appt.updated_at = datetime.utcnow()

    await db.commit()
    await db.refresh(appt)
    return appt


# ── 予定の削除 ───────────────────────────────────────────

@router.delete("/appointments/{appt_id}")
async def delete_appointment(
    appt_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(MedicalAppointment).where(
            MedicalAppointment.id == appt_id,
            MedicalAppointment.patient_id == patient.id,
        )
    )
    appt = result.scalar_one_or_none()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    await db.delete(appt)
    await db.commit()
    return {"message": "Appointment deleted"}


# ── 共有トークン生成 ─────────────────────────────────────

@router.post("/appointments/{appt_id}/share")
async def share_appointment(
    appt_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(MedicalAppointment).where(
            MedicalAppointment.id == appt_id,
            MedicalAppointment.patient_id == patient.id,
        )
    )
    appt = result.scalar_one_or_none()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")

    if not appt.share_token:
        appt.share_token = secrets.token_urlsafe(32)
        await db.commit()
        await db.refresh(appt)

    return {"share_token": appt.share_token}


# ── 公開: 共有トークンで予定を表示 (認証不要) ──────────────

@public_router.get("/appointment/{token}")
async def get_shared_appointment(
    token: str,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(MedicalAppointment).where(MedicalAppointment.share_token == token)
    )
    appt = result.scalar_one_or_none()
    if not appt:
        raise HTTPException(status_code=404, detail="Not found or link expired")

    return {
        "title": appt.title,
        "event_type": appt.event_type.value,
        "start_date": appt.start_date,
        "end_date": appt.end_date,
        "hospital_name": appt.hospital_name,
        "department": appt.department,
        "notes": appt.notes,
    }
