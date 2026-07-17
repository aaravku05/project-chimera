import asyncio
import bcrypt
from app.db.database import engine, async_session_factory
from app.memory import UserModel, WorkspaceModel, WorkspaceMemberModel
from app.models.domain import UserRole, WorkspaceRole, _new_id

async def seed():
    hashed = bcrypt.hashpw("password".encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    async with async_session_factory() as session:
        admin_user = UserModel(
            id=_new_id(),
            username="admin",
            hashed_password=hashed,
            role=UserRole.ADMIN,
            is_approved=True,
            rate_limit_rpm=100,
            rate_limit_rpd=5000
        )
        session.add(admin_user)
        
        ws = WorkspaceModel(id=_new_id(), name="Admin's Workspace", owner_id=admin_user.id)
        member = WorkspaceMemberModel(workspace_id=ws.id, user_id=admin_user.id, role=WorkspaceRole.ADMIN)
        session.add(ws)
        session.add(member)
        
        await session.commit()
        print("Admin user and workspace created.")

if __name__ == "__main__":
    asyncio.run(seed())
