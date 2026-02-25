from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import User, MedicalRecord, AuditLog, UserRole, RecordType
from schemas import (
    RecordCreateRequest, RecordUpdateRequest, RecordResponse, UserResponse,
)
from auth import require_doctor

router = APIRouter(prefix="/api/doctor", tags=["doctor"])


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
        is_doctor_authored=True,
    )


@router.get("/patients", response_model=list[UserResponse])
async def list_patients(
    db: AsyncSession = Depends(get_db),
    doctor: User = Depends(require_doctor),
):
    result = await db.execute(select(User).where(User.role == UserRole.patient))
    return result.scalars().all()


@router.get("/records/{patient_id}", response_model=list[RecordResponse])
async def list_records(
    patient_id: str,
    db: AsyncSession = Depends(get_db),
    doctor: User = Depends(require_doctor),
):
    result = await db.execute(
        select(MedicalRecord)
        .where(
            MedicalRecord.patient_id == patient_id,
            MedicalRecord.doctor_id == doctor.id,
        )
        .order_by(MedicalRecord.created_at.desc())
    )
    records = result.scalars().all()
    return [_build_record_response(r, doctor.display_name) for r in records]


@router.post("/records", response_model=RecordResponse)
async def create_record(
    req: RecordCreateRequest,
    db: AsyncSession = Depends(get_db),
    doctor: User = Depends(require_doctor),
):
    # Verify patient exists
    result = await db.execute(
        select(User).where(User.id == req.patient_id, User.role == UserRole.patient)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Patient not found")

    record = MedicalRecord(
        patient_id=req.patient_id,
        doctor_id=doctor.id,
        record_type=RecordType.doctor_record,
        title=req.title,
        body=req.body,
        image_url=req.image_url,
        hospital_name=req.hospital_name,
        hospital_address=req.hospital_address,
        department=req.department,
    )
    db.add(record)

    audit = AuditLog(
        actor_id=doctor.id,
        action="create_record",
        resource_type="medical_record",
        resource_id=record.id,
    )
    db.add(audit)

    await db.commit()
    await db.refresh(record)

    return _build_record_response(record, doctor.display_name)


@router.put("/records/{record_id}", response_model=RecordResponse)
async def update_record(
    record_id: str,
    req: RecordUpdateRequest,
    db: AsyncSession = Depends(get_db),
    doctor: User = Depends(require_doctor),
):
    result = await db.execute(
        select(MedicalRecord).where(
            MedicalRecord.id == record_id,
            MedicalRecord.doctor_id == doctor.id,
        )
    )
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    if req.title is not None:
        record.title = req.title
    if req.body is not None:
        record.body = req.body
    if req.hospital_name is not None:
        record.hospital_name = req.hospital_name
    if req.hospital_address is not None:
        record.hospital_address = req.hospital_address
    if req.department is not None:
        record.department = req.department
    if req.image_url is not None:
        record.image_url = req.image_url
    record.updated_at = datetime.utcnow()

    audit = AuditLog(
        actor_id=doctor.id,
        action="update_record",
        resource_type="medical_record",
        resource_id=record.id,
    )
    db.add(audit)

    await db.commit()
    await db.refresh(record)

    return _build_record_response(record, doctor.display_name)
