import asyncio
import httpx
from app.db.database import async_session_factory
from app.api.auth_utils import create_access_token
from app.memory import UserModel
from sqlalchemy.future import select

async def test():
    async with async_session_factory() as session:
        stmt = select(UserModel).where(UserModel.username == 'test_role_user3') # this is the invited user
        invited_user = (await session.execute(stmt)).scalar_one_or_none()
        
    if not invited_user:
        print("Invited user not found")
        return
        
    token = create_access_token(data={"sub": "test_role_user3"})
    
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        headers = {"Authorization": f"Bearer {token}"}
        r = await client.get("/api/workspaces", headers=headers)
        workspaces = r.json()
        print("Workspaces returned for invited user:")
        for w in workspaces:
            print(f"Name: {w.get('name')}, owner_id: {w.get('owner_id')}, invited_user_id: {invited_user.id}")
            print(f"isOwner in React: {w.get('owner_id') == invited_user.id}")

if __name__ == "__main__":
    asyncio.run(test())
