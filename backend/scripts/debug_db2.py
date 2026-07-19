import asyncio
from app.db.database import async_session_factory
from app.memory import UserModel, WorkspaceModel, WorkspaceMemberModel
from sqlalchemy.future import select

async def debug():
    async with async_session_factory() as session:
        # Get aarav
        stmt = select(UserModel).where(UserModel.username == 'aarav')
        aarav = (await session.execute(stmt)).scalar_one_or_none()
        print("aarav id:", aarav.id if aarav else None)
        
        # Get sparsh
        stmt = select(UserModel).where(UserModel.username == 'sparsh')
        sparsh = (await session.execute(stmt)).scalar_one_or_none()
        print("sparsh id:", sparsh.id if sparsh else None)
        
        # Get workspaces
        stmt = select(WorkspaceModel)
        workspaces = (await session.execute(stmt)).scalars().all()
        for ws in workspaces:
            print(f"Workspace: {ws.name}, owner_id: {ws.owner_id}")
            
if __name__ == "__main__":
    asyncio.run(debug())
