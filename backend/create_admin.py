import asyncio
import bcrypt
from app.db.database import engine, async_session_factory
from app.memory import UserModel, Base
from app.models.domain import UserRole, _new_id

async def create_admin():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        
    print("Welcome to Project Chimera Admin Setup")
    username = input("Enter admin username: ").strip()
    password = input("Enter admin password: ").strip()
    
    if not username or not password:
        print("Username and password required.")
        return

    hashed = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    async with async_session_factory() as session:
        # Check if exists
        from sqlalchemy.future import select
        result = await session.execute(select(UserModel).filter_by(username=username))
        existing = result.scalar_one_or_none()
        if existing:
            print(f"User {username} already exists.")
            return
            
        admin_user = UserModel(
            id=_new_id(),
            username=username,
            hashed_password=hashed,
            role=UserRole.ADMIN,
            is_approved=True,  # Admins are automatically approved
            rate_limit_rpm=100,  # High limit for admins
            rate_limit_rpd=5000  # High limit for admins
        )
        session.add(admin_user)
        await session.commit()
        print(f"Admin user '{username}' created successfully!")

if __name__ == "__main__":
    asyncio.run(create_admin())
