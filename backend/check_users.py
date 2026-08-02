import asyncio
from app.db.database import engine
from app.memory import UserModel
from sqlalchemy.future import select
from sqlalchemy.ext.asyncio import AsyncSession

async def main():
    async with AsyncSession(engine) as s:
        res = await s.execute(select(UserModel))
        for u in res.scalars().all():
            print(f"User: {u.username} | Email: {u.email} | Phone: {u.phone_number} | Verified: {u.is_phone_verified} | Status: {u.status}")

if __name__ == "__main__":
    asyncio.run(main())
