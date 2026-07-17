import asyncio
import httpx

async def test():
    async with httpx.AsyncClient() as client:
        # 1. Login
        res = await client.post("http://localhost:8000/api/auth/login", data={"username": "admin", "password": "password"})
        if not res.is_success:
            print("Login failed:", res.text)
            return
        token = res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # 2. Get Workspaces
        res = await client.get("http://localhost:8000/api/workspaces", headers=headers)
        if not res.is_success:
            print("Get Workspaces failed:", res.text)
            return
        workspaces = res.json()
        print("Workspaces:", workspaces)
        if not workspaces:
            print("No workspaces found.")
            return
        ws_id = workspaces[0]["id"]
        
        # 3. Create Session
        res = await client.post(f"http://localhost:8000/api/workspaces/{ws_id}/sessions", json={"workspace_id": ws_id}, headers=headers)
        if not res.is_success:
            print("Create Session failed:", res.text)
            return
        session_id = res.json()["id"]
        print("Session ID:", session_id)
        
        # 4. Stream Prompt
        res = await client.post("http://localhost:8000/api/cognition/stream", json={
            "prompt": "Give me a complex idea for a startup that solves world hunger using drone swarms.",
            "session_id": session_id,
            "workspace_id": ws_id,
            "use_global_memory": True
        }, headers=headers)
        if not res.is_success:
            print("Stream prompt failed:", res.text)
            return
        print("Stream headers:", res.headers)
        async for chunk in res.aiter_text():
            print(chunk)

if __name__ == "__main__":
    asyncio.run(test())
