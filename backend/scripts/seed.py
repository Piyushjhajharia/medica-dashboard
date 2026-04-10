# run once to seed default admin and doctor accounts

import asyncio
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy import select
from app.models.models import User, UserRole
from app.core.security import get_password_hash
from app.core.config import settings


async def seed():
    engine = create_async_engine(settings.DATABASE_URL)
    SessionLocal = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async with SessionLocal() as db:
        # Check if admin already exists
        result = await db.execute(select(User).where(User.email == "admin@hospital.com"))
        existing = result.scalar_one_or_none()

        if existing:
            print("✅ Admin user already exists.")
        else:
            admin = User(
                email="admin@hospital.com",
                full_name="System Admin",
                hashed_password=get_password_hash("Admin@1234"),
                role=UserRole.ADMIN,
                is_active=True,
            )
            db.add(admin)

            doctor = User(
                email="doctor@hospital.com",
                full_name="Dr. Rajesh Kumar",
                hashed_password=get_password_hash("Doctor@1234"),
                role=UserRole.DOCTOR,
                is_active=True,
            )
            db.add(doctor)

            await db.commit()
            print(" Seed complete")
            print("   Admin:  admin@hospital.com  / Admin@1234")
            print("   Doctor: doctor@hospital.com / Doctor@1234")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed())
