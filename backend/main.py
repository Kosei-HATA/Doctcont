import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from database import engine, Base


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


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
app.include_router(estimate_router)
app.include_router(message_router)
app.include_router(company_router)
app.include_router(admin_router)
