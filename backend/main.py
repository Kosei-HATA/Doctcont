import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from database import engine, Base, async_session


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    # Seed admin account if none exists
    await _seed_admin()
    yield


async def _seed_admin():
    from sqlalchemy import select
    from models import User, UserRole
    from auth import hash_password
    from passlib.context import CryptContext
    pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")

    admin_password = os.getenv("ADMIN_PASSWORD", "admin")
    async with async_session() as session:
        # ── Admin ──────────────────────────────────────────────────────
        result = await session.execute(select(User).where(User.role == UserRole.admin))
        if result.scalar_one_or_none() is None:
            session.add(User(
                username="admin",
                display_name="管理者",
                hashed_password=hash_password(admin_password),
                role=UserRole.admin,
                is_approved=True,
            ))

        # ── Test accounts (auto-seed so app is usable after any restart) ──
        test_users = [
            dict(username="doctor1",  display_name="田中医師",          role=UserRole.doctor,  is_approved=True),
            dict(username="patient1", display_name="さくら",            role=UserRole.patient, is_approved=True, age=28, diagnosis="乳がん（ステージI）"),
            dict(username="patient2", display_name="ひまわり",          role=UserRole.patient, is_approved=True, age=35, diagnosis="2型糖尿病"),
            dict(username="patient3", display_name="つくし",            role=UserRole.patient, is_approved=True, age=22, diagnosis="喘息"),
            dict(username="company1", display_name="〇〇生命保険株式会社", role=UserRole.company, is_approved=True),
        ]
        for u in test_users:
            exists = await session.execute(select(User).where(User.username == u["username"]))
            if exists.scalar_one_or_none() is None:
                session.add(User(
                    hashed_password=pwd_ctx.hash("password123"),
                    **u,
                ))

        await session.commit()


app = FastAPI(title="Medical Records + Community", lifespan=lifespan)

# CORS — configure via ALLOWED_ORIGINS env var (comma-separated)
_raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")
allow_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static files for uploads
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/api/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# Routers
from routers.auth_router import router as auth_router
from routers.doctor_router import router as doctor_router
from routers.patient_router import router as patient_router
from routers.share_router import router as share_router
from routers.community_router import router as community_router
from routers.notification_router import router as notification_router
from routers.group_router import router as group_router
from routers.upload_router import router as upload_router
from routers.dev_router import router as dev_router
from routers.health_router import router as health_router
from routers.estimate_router import router as estimate_router
from routers.message_router import router as message_router
from routers.company_router import router as company_router
from routers.admin_router import router as admin_router
from routers.appointment_router import router as appointment_router, public_router as appointment_public_router

app.include_router(auth_router)
app.include_router(doctor_router)
app.include_router(patient_router)
app.include_router(share_router)
app.include_router(community_router)
app.include_router(notification_router)
app.include_router(group_router)
app.include_router(upload_router)
app.include_router(dev_router)
app.include_router(health_router)
app.include_router(appointment_router)
app.include_router(appointment_public_router)
app.include_router(estimate_router)
app.include_router(message_router)
app.include_router(company_router)
app.include_router(admin_router)
