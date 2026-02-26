from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import User, HealthProfile, VitalLog
from schemas import (
    HealthProfileRequest, HealthProfileResponse,
    VitalLogRequest, VitalLogResponse,
)
from auth import require_patient

router = APIRouter(prefix="/api/patient/me", tags=["health"])


# ── Health Profile ────────────────────────────

@router.get("/health", response_model=HealthProfileResponse)
async def get_health_profile(
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(HealthProfile).where(HealthProfile.patient_id == patient.id)
    )
    profile = result.scalar_one_or_none()
    if not profile:
        # Create empty profile
        profile = HealthProfile(patient_id=patient.id)
        db.add(profile)
        await db.commit()
        await db.refresh(profile)
    return profile


@router.put("/health", response_model=HealthProfileResponse)
async def update_health_profile(
    req: HealthProfileRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(HealthProfile).where(HealthProfile.patient_id == patient.id)
    )
    profile = result.scalar_one_or_none()

    if not profile:
        profile = HealthProfile(patient_id=patient.id)
        db.add(profile)

    profile.diet_restrictions = req.diet_restrictions
    profile.can_travel = req.can_travel
    profile.travel_notes = req.travel_notes
    profile.exercise_level = req.exercise_level
    profile.allergies = req.allergies
    profile.current_medications = req.current_medications
    profile.mobility_level = req.mobility_level
    profile.sleep_quality = req.sleep_quality
    profile.pain_level = req.pain_level
    profile.additional_notes = req.additional_notes
    # 新質問票フィールド
    profile.forbidden_foods = req.forbidden_foods
    profile.exercise_restriction = req.exercise_restriction
    profile.outing_restriction = req.outing_restriction
    profile.prolonged_standing = req.prolonged_standing
    profile.desk_work = req.desk_work
    profile.alcohol = req.alcohol
    profile.smoking = req.smoking
    profile.bathing = req.bathing
    profile.transportation = req.transportation
    profile.driving = req.driving
    profile.medication_status = req.medication_status
    profile.needs_hospital_visit = req.needs_hospital_visit
    profile.medication_side_effects = req.medication_side_effects
    profile.heavy_lifting = req.heavy_lifting
    profile.commute_method = req.commute_method
    profile.updated_at = datetime.utcnow()

    await db.commit()
    await db.refresh(profile)
    return profile


# ── Vital Logs ────────────────────────────────

@router.get("/vitals", response_model=list[VitalLogResponse])
async def list_vitals(
    limit: int = 30,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(VitalLog)
        .where(VitalLog.patient_id == patient.id)
        .order_by(VitalLog.recorded_at.desc())
        .limit(limit)
    )
    return result.scalars().all()


@router.post("/vitals", response_model=VitalLogResponse)
async def create_vital(
    req: VitalLogRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    vital = VitalLog(
        patient_id=patient.id,
        temperature=req.temperature,
        systolic_bp=req.systolic_bp,
        diastolic_bp=req.diastolic_bp,
        weight=req.weight,
        note=req.note,
    )
    db.add(vital)
    await db.commit()
    await db.refresh(vital)
    return vital


@router.delete("/vitals/{vital_id}")
async def delete_vital(
    vital_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(VitalLog).where(
            VitalLog.id == vital_id,
            VitalLog.patient_id == patient.id,
        )
    )
    vital = result.scalar_one_or_none()
    if not vital:
        raise HTTPException(status_code=404, detail="Vital log not found")
    await db.delete(vital)
    await db.commit()
    return {"message": "Vital log deleted"}
