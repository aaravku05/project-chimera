import asyncio
import httpx
from app.db.database import async_session_factory
from app.api.auth_utils import create_access_token
from app.memory import UserModel
from sqlalchemy.future import select

async def test():
    async with async_session_factory() as session:
        stmt = select(UserModel).where(UserModel.username == 'aarav')
        aarav = (await session.execute(stmt)).scalar_one_or_none()
        
    token = create_access_token(data={"sub": "aarav"})
    
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        headers = {"Authorization": f"Bearer {token}"}
        r = await client.get("/api/workspaces", headers=headers)
        workspaces = r.json()
        print("Workspaces returned for aarav:")
        for w in workspaces:
            print(f"Name: {w['name']}, owner_id: {w['owner_id']}, aarav_id: {aarav.id}")
            print(f"isOwner in React: {w['owner_id'] == aarav.id}")

if __name__ == "__main__":
    asyncio.run(test())
