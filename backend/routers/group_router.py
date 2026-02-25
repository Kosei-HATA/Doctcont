from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from database import get_db
from models import User, FriendGroup, FriendGroupMember, UserRole
from schemas import (
    GroupCreateRequest, GroupResponse, GroupMemberRequest, GroupMemberResponse,
)
from auth import require_patient

router = APIRouter(prefix="/api/patient/me/groups", tags=["groups"])


@router.post("", response_model=GroupResponse)
async def create_group(
    req: GroupCreateRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    if not req.name.strip():
        raise HTTPException(status_code=400, detail="Group name cannot be empty")

    group = FriendGroup(
        owner_patient_id=patient.id,
        name=req.name.strip(),
    )
    db.add(group)
    await db.commit()
    await db.refresh(group)

    return GroupResponse(
        id=group.id, name=group.name,
        member_count=0, members=[], created_at=group.created_at,
    )


@router.get("", response_model=list[GroupResponse])
async def list_groups(
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(FriendGroup)
        .where(FriendGroup.owner_patient_id == patient.id)
        .order_by(FriendGroup.created_at.desc())
    )
    groups = result.scalars().all()

    out = []
    for g in groups:
        # Get members with display names
        members_result = await db.execute(
            select(FriendGroupMember, User)
            .join(User, FriendGroupMember.member_patient_id == User.id)
            .where(FriendGroupMember.group_id == g.id)
        )
        members_rows = members_result.all()
        members = [
            GroupMemberResponse(
                id=m.id, member_patient_id=m.member_patient_id,
                display_name=u.display_name,
            )
            for m, u in members_rows
        ]
        out.append(GroupResponse(
            id=g.id, name=g.name,
            member_count=len(members), members=members,
            created_at=g.created_at,
        ))
    return out


@router.delete("/{group_id}")
async def delete_group(
    group_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(FriendGroup).where(
            FriendGroup.id == group_id,
            FriendGroup.owner_patient_id == patient.id,
        )
    )
    group = result.scalar_one_or_none()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    await db.delete(group)
    await db.commit()
    return {"message": "Group deleted"}


@router.post("/{group_id}/members", response_model=GroupMemberResponse)
async def add_member(
    group_id: str,
    req: GroupMemberRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    # Verify group ownership
    result = await db.execute(
        select(FriendGroup).where(
            FriendGroup.id == group_id,
            FriendGroup.owner_patient_id == patient.id,
        )
    )
    group = result.scalar_one_or_none()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    # Verify target is a patient
    result = await db.execute(
        select(User).where(User.id == req.member_patient_id, User.role == UserRole.patient)
    )
    target_user = result.scalar_one_or_none()
    if not target_user:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Check not already a member
    result = await db.execute(
        select(FriendGroupMember).where(
            FriendGroupMember.group_id == group_id,
            FriendGroupMember.member_patient_id == req.member_patient_id,
        )
    )
    if result.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Already a member")

    member = FriendGroupMember(
        group_id=group_id,
        member_patient_id=req.member_patient_id,
    )
    db.add(member)
    await db.commit()
    await db.refresh(member)

    return GroupMemberResponse(
        id=member.id,
        member_patient_id=member.member_patient_id,
        display_name=target_user.display_name,
    )


@router.delete("/{group_id}/members/{member_id}")
async def remove_member(
    group_id: str,
    member_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    # Verify group ownership
    result = await db.execute(
        select(FriendGroup).where(
            FriendGroup.id == group_id,
            FriendGroup.owner_patient_id == patient.id,
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Group not found")

    result = await db.execute(
        select(FriendGroupMember).where(
            FriendGroupMember.id == member_id,
            FriendGroupMember.group_id == group_id,
        )
    )
    member = result.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")

    await db.delete(member)
    await db.commit()
    return {"message": "Member removed"}


@router.get("/patients", response_model=list[dict])
async def search_patients(
    q: str = "",
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    """Search patients for adding to groups (exclude self)."""
    query = select(User).where(
        User.role == UserRole.patient,
        User.id != patient.id,
    )
    if q:
        query = query.where(User.display_name.contains(q))
    query = query.limit(20)

    result = await db.execute(query)
    users = result.scalars().all()
    return [
        {"id": u.id, "display_name": u.display_name}
        for u in users
    ]
