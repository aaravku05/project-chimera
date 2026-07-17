import asyncio
from app.db.database import async_session_factory
from app.api.auth import register
from app.api.workspaces import create_workspace, WorkspaceCreate
from app.models.domain import UserCreate, User, UserRole
from datetime import datetime, timezone

async def test_db():
    async with async_session_factory() as session:
        # Create user A
        user_create = UserCreate(username="test_direct_user_1", password="Password1")
        new_user = UserModel(id="d0302aa8054541e8a0073aa5e8b6a388", username="test_direct_user_1", hashed_password="pw")
        session.add(new_user)
        try:
            await session.flush()
            print("User flushed")
            ws = WorkspaceModel(id="ad7292ac9b4945f99cbcf5d84ff1cad4", name="W", owner_id=new_user.id)
            session.add(ws)
            await session.flush()
            print("WS flushed")
            member = WorkspaceMemberModel(workspace_id=ws.id, user_id=new_user.id)
            session.add(member)
            await session.flush()
            print("Member flushed")
            await session.commit()
        except Exception as e:
            print("DB Error:", e)

        # Create user B
        user_create2 = UserCreate(username="test_direct_user_2", password="Password1")
        try:
            new_user2 = await register(user_data=user_create2, session=session)
            print("Register B Success:", new_user2.username)
        except Exception as e:
            print("Register B Error:", e)
            
        # Create Workspace for A
        mock_current_user = User(
            id="test_id_123",
            username="test_direct_user_1",
            role=UserRole.USER,
            is_approved=True,
            rate_limit_rpm=2,
            rate_limit_rpd=50,
            created_at=datetime.now(timezone.utc)
        )
        ws_create = WorkspaceCreate(name="My Workspace")
        try:
            ws = await create_workspace(data=ws_create, current_user=mock_current_user, session=session)
            print("Create Workspace Success:", ws.id)
        except Exception as e:
            import traceback
            traceback.print_exc()
            print("Create Workspace Error:", e)

if __name__ == "__main__":
    asyncio.run(test_db())
