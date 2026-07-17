import asyncio
import httpx

async def test():
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # 1. Register User A
        r = await client.post("/api/auth/register", json={"username": "userA_test1", "password": "Password1"})
        print("Register A:", r.status_code, r.text)
        
        # Login User A
        r = await client.post("/api/auth/login", data={"username": "userA_test1", "password": "Password1"})
        token_A = r.json().get("access_token")
        headers_A = {"Authorization": f"Bearer {token_A}"}
        
        # 2. Create Workspace
        r = await client.post("/api/workspaces", json={"name": "Test Workspace"}, headers=headers_A)
        print("Create Workspace A:", r.status_code, r.text)
        if r.status_code != 200:
            return
        ws_id = r.json()["id"]
        
        # 3. Register User B
        r = await client.post("/api/auth/register", json={"username": "userB_test1", "password": "Password1"})
        print("Register B:", r.status_code, r.text)
        
        # 4. Invite User B to Workspace
        r = await client.post(f"/api/workspaces/{ws_id}/members", json={"username": "userB_test1"}, headers=headers_A)
        print("Invite B:", r.status_code, r.text)

        # Login User B
        r = await client.post("/api/auth/login", data={"username": "userB_test1", "password": "Password1"})
        token_B = r.json().get("access_token")
        headers_B = {"Authorization": f"Bearer {token_B}"}

        # 5. User B tries to leave
        r = await client.get("/api/auth/me", headers=headers_B)
        user_b_id = r.json()["id"]
        print("User B ID:", user_b_id)
        
        r = await client.delete(f"/api/workspaces/{ws_id}/members/{user_b_id}", headers=headers_B)
        print("User B Leave:", r.status_code, r.text)

if __name__ == "__main__":
    asyncio.run(test())
