import asyncio
import os
import sys
import bcrypt
from app.db.database import engine, async_session_factory
from app.memory import UserModel, WorkspaceModel, WorkspaceMemberModel, Base
from app.models.domain import UserRole, WorkspaceRole, _new_id

async def create_admin():
    # Safety gate: require explicit opt-in via environment variable
    if os.environ.get("CHIMERA_ALLOW_ADMIN_CREATION") != "true":
        print("⚠️  Admin creation is disabled.")
        print("   Set CHIMERA_ALLOW_ADMIN_CREATION=true to enable.")
        print("   Example: set CHIMERA_ALLOW_ADMIN_CREATION=true && python create_admin.py")
        sys.exit(1)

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
        
        ws = WorkspaceModel(id=_new_id(), name=f"{username}'s Workspace", owner_id=admin_user.id)
        member = WorkspaceMemberModel(workspace_id=ws.id, user_id=admin_user.id, role=WorkspaceRole.ADMIN)
        session.add(ws)
        session.add(member)
        
        await session.commit()
        print(f"Admin user '{username}' created successfully!")

if __name__ == "__main__":
    asyncio.run(create_admin())
