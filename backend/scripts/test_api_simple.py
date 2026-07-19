import asyncio
import httpx
from app.api.auth_utils import create_access_token

async def test():
    token = create_access_token(data={"sub": "aarav"})
    
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        headers = {"Authorization": f"Bearer {token}"}
        r = await client.get("/api/workspaces", headers=headers)
        workspaces = r.json()
        print(workspaces)

if __name__ == "__main__":
    asyncio.run(test())
