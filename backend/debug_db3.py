import asyncio
from app.db.database import async_session_factory
from app.memory import UserModel, WorkspaceModel
from sqlalchemy.future import select

async def debug():
    async with async_session_factory() as session:
        stmt = select(UserModel).where(UserModel.username == 'aarav')
        aarav = (await session.execute(stmt)).scalar_one_or_none()
        if not aarav:
            print("aarav not found!")
            return
            
        print("aarav id:", aarav.id)
        
        stmt = select(WorkspaceModel)
        workspaces = (await session.execute(stmt)).scalars().all()
        for ws in workspaces:
            if ws.name == "Sparsh 's Workspace":
                print(f"Workspace: {ws.name}, owner_id: {ws.owner_id}, matches aarav: {ws.owner_id == aarav.id}")
            
if __name__ == "__main__":
    asyncio.run(debug())
