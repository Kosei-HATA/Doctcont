from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import User, UserRole, Post
from schemas import UserResponse
from auth import require_admin

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/pending", response_model=list[UserResponse])
async def get_pending_users(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    # Fetch all users that are not approved, typically doctors and companies
    result = await db.execute(
        select(User)
        .where(User.is_approved == False)
        .order_by(User.created_at.desc())
    )
    return result.scalars().all()


@router.post("/users/{user_id}/approve", response_model=UserResponse)
async def approve_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    target_user = result.scalar_one_or_none()

    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    if target_user.is_approved:
        raise HTTPException(status_code=400, detail="User is already approved")

    target_user.is_approved = True
    await db.commit()
    await db.refresh(target_user)

    return target_user


@router.get("/users", response_model=list[UserResponse])
async def list_all_users(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """List all non-admin users for moderation."""
    result = await db.execute(
        select(User)
        .where(User.role != UserRole.admin)
        .order_by(User.created_at.desc())
    )
    return result.scalars().all()


@router.delete("/users/{user_id}")
async def ban_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Ban a user by marking them as not approved (disables login)."""
    result = await db.execute(select(User).where(User.id == user_id))
    target = result.scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.role == UserRole.admin:
        raise HTTPException(status_code=403, detail="Cannot ban admin")
    target.is_approved = False
    await db.commit()
    return {"message": "User banned"}


@router.delete("/posts/{post_id}")
async def admin_delete_post(
    post_id: str,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Admin: soft-delete any community post."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    post.deleted_at = datetime.utcnow()
    await db.commit()
    return {"message": "Post deleted"}


@router.get("/posts")
async def list_all_posts(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Admin: list all non-deleted community posts."""
    result = await db.execute(
        select(Post, User)
        .join(User, Post.author_patient_id == User.id)
        .where(Post.deleted_at.is_(None))
        .order_by(Post.created_at.desc())
        .limit(100)
    )
    rows = result.all()
    return [
        {
            "id": post.id,
            "author_display_name": author.display_name,
            "text": post.text,
            "image_url": post.image_url,
            "created_at": post.created_at,
        }
        for post, author in rows
    ]
