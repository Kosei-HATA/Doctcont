from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
import os
import re

_raw_url = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///app.db")

# Convert standard postgresql:// URL to asyncpg format for SQLAlchemy
if _raw_url.startswith("postgresql://") or _raw_url.startswith("postgres://"):
    _raw_url = re.sub(r"^postgres(ql)?://", "postgresql+asyncpg://", _raw_url)
    # asyncpg uses ssl=require instead of sslmode=require; channel_binding is unsupported
    _raw_url = re.sub(r"[&?]sslmode=require", "", _raw_url)
    _raw_url = re.sub(r"[&?]channel_binding=require", "", _raw_url)
    # Re-add ssl as a connect_arg (done via engine kwargs below)
    DATABASE_URL = _raw_url
    CONNECT_ARGS = {"ssl": True}
else:
    DATABASE_URL = _raw_url
    CONNECT_ARGS = {}

engine = create_async_engine(DATABASE_URL, echo=False, connect_args=CONNECT_ARGS)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncSession:  # type: ignore
    async with async_session() as session:
        yield session
