import asyncio
import argparse
from sqlalchemy.future import select
from sqlalchemy import update

from app.db.database import get_db
from app.memory import UserModel
from app.models.domain import UserRole

async def make_admin(username: str):
    # get_db is an async generator
    db_gen = get_db()
    session = await db_gen.__anext__()
    
    try:
        stmt = select(UserModel).where(UserModel.username == username)
        result = await session.execute(stmt)
        user = result.scalar_one_or_none()
        
        if not user:
            print(f"Error: User '{username}' not found. Please register this username via the UI first.")
            return

        user.role = UserRole.ADMIN
        user.is_approved = True
        
        await session.commit()
        print(f"Success! User '{username}' is now an Admin and is approved.")
    except Exception as e:
        print(f"An error occurred: {e}")
    finally:
        await session.close()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Make an existing user an Admin.")
    parser.add_argument("username", type=str, help="The username to promote to admin")
    args = parser.parse_args()
    
    asyncio.run(make_admin(args.username))
