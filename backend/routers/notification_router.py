from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from database import get_db
from models import User, Notification
from schemas import NotificationResponse, NotificationsListResponse
from auth import require_patient

router = APIRouter(prefix="/api/patient", tags=["notifications"])


@router.get("/me/notifications", response_model=NotificationsListResponse)
async def list_notifications(
    unread: bool = False,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    query = select(Notification).where(
        Notification.recipient_patient_id == patient.id
    )
    if unread:
        query = query.where(Notification.read_at.is_(None))
    query = query.order_by(Notification.created_at.desc())

    result = await db.execute(query)
    notifications = result.scalars().all()

    # Unread count
    count_result = await db.execute(
        select(func.count(Notification.id)).where(
            Notification.recipient_patient_id == patient.id,
            Notification.read_at.is_(None),
        )
    )
    unread_count = count_result.scalar()

    return NotificationsListResponse(
        notifications=[
            NotificationResponse(
                id=n.id,
                type=n.type.value,
                payload_json=n.payload_json,
                created_at=n.created_at,
                read_at=n.read_at,
            )
            for n in notifications
        ],
        unread_count=unread_count,
    )


@router.post("/me/notifications/{notification_id}/read")
async def mark_read(
    notification_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.recipient_patient_id == patient.id,
        )
    )
    notification = result.scalar_one_or_none()
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")

    notification.read_at = datetime.utcnow()
    await db.commit()
    return {"message": "Marked as read"}
