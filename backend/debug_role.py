import asyncio
import httpx

async def test():
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # Register User A
        r = await client.post("/api/auth/register", json={"username": "test_role_user2", "password": "Password1"})
        token = r.json().get("access_token")
        if not token:
            r = await client.post("/api/auth/login", data={"username": "test_role_user2", "password": "Password1"})
            token = r.json().get("access_token")
        
        headers = {"Authorization": f"Bearer {token}"}
        
        r = await client.get("/api/workspaces", headers=headers)
        ws_id = r.json()[0]["id"]
        
        r = await client.post("/api/auth/register", json={"username": "test_role_user3", "password": "Password1"})
        r = await client.post(f"/api/workspaces/{ws_id}/members", json={"username": "test_role_user3"}, headers=headers)
        
        r = await client.get(f"/api/workspaces/{ws_id}/members", headers=headers)
        print("Members:", r.json())

if __name__ == "__main__":
    asyncio.run(test())
