import asyncio
import os
import sys

# Add parent directory to path so we can import from backend
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import async_session
from models import User, UserRole
from auth import hash_password

async def create_admin(username="admin", password="password"):
    async with async_session() as session:
        # Check if exists
        from sqlalchemy import select
        result = await session.execute(select(User).where(User.username == username))
        existing_admin = result.scalar_one_or_none()
        
        if existing_admin:
            print(f"Admin user '{username}' already exists.")
            return

        admin = User(
            username=username,
            hashed_password=hash_password(password),
            role=UserRole.admin,
            is_approved=True,
            display_name="System Admin",
        )
        session.add(admin)
        await session.commit()
        print(f"Admin user '{username}' created successfully with password '{password}'.")

if __name__ == "__main__":
    asyncio.run(create_admin())
