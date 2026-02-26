from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import User, UserRole
from schemas import RegisterRequest, LoginRequest, UserResponse, UserProfileUpdateRequest
from auth import (
    hash_password, verify_password, create_access_token,
    set_token_cookie, clear_token_cookie, get_current_user,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse)
async def register(req: RegisterRequest, response: Response, db: AsyncSession = Depends(get_db)):
    # Check existing
    result = await db.execute(select(User).where(User.username == req.username))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already exists")

    if req.role not in ("doctor", "patient", "company", "admin"):
        raise HTTPException(status_code=400, detail="Role must be 'doctor', 'patient', 'company', or 'admin'")

    user = User(
        username=req.username,
        hashed_password=hash_password(req.password),
        role=UserRole(req.role),
        real_name=req.real_name,
        display_name=req.display_name or req.username,
        is_approved=(req.role in ("patient", "admin")), # patient and admin are auto-approved
        age=req.age,
        diagnosis=req.diagnosis,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_access_token({"sub": user.id, "role": user.role.value})
    set_token_cookie(response, token)

    return UserResponse(
        id=user.id, 
        username=user.username, 
        role=user.role.value, 
        is_approved=user.is_approved, 
        real_name=user.real_name, 
        display_name=user.display_name, 
        age=user.age, 
        diagnosis=user.diagnosis,
        access_token=token
    )


@router.post("/login", response_model=UserResponse)
async def login(req: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == req.username))
    user = result.scalar_one_or_none()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not user.is_approved:
        raise HTTPException(status_code=403, detail="Account is banned or pending approval")

    token = create_access_token({"sub": user.id, "role": user.role.value})
    set_token_cookie(response, token)

    return UserResponse(
        id=user.id, 
        username=user.username, 
        role=user.role.value, 
        is_approved=user.is_approved, 
        real_name=user.real_name, 
        display_name=user.display_name, 
        age=user.age, 
        diagnosis=user.diagnosis,
        access_token=token
    )


@router.post("/logout")
async def logout(response: Response):
    clear_token_cookie(response)
    return {"message": "Logged out"}


@router.get("/me", response_model=UserResponse)
async def me(user: User = Depends(get_current_user)):
    return UserResponse(id=user.id, username=user.username, role=user.role.value, is_approved=user.is_approved, real_name=user.real_name, display_name=user.display_name, age=user.age, diagnosis=user.diagnosis)


@router.put("/me/profile", response_model=UserResponse)
async def update_profile(
    req: UserProfileUpdateRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if req.real_name is not None:
        user.real_name = req.real_name
    if req.display_name is not None:
        user.display_name = req.display_name
    if req.age is not None:
        user.age = req.age
    if req.diagnosis is not None:
        user.diagnosis = req.diagnosis
    await db.commit()
    await db.refresh(user)
    return UserResponse(id=user.id, username=user.username, role=user.role.value, is_approved=user.is_approved, real_name=user.real_name, display_name=user.display_name, age=user.age, diagnosis=user.diagnosis)
