import asyncio
import uuid
from datetime import datetime, timezone

from app.db.database import engine
from app.memory import (
    Base, UserModel, WorkspaceModel, WorkspaceMemberModel
)
from app.models.domain import UserRole, UserStatus, WorkspaceRole
from app.api.auth_utils import get_password_hash
from sqlalchemy.ext.asyncio import AsyncSession


async def reset_and_seed_admin():
    async with engine.begin() as conn:
        # Recreate all tables cleanly
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSession(engine) as session:
        admin_id = uuid.uuid4().hex
        admin_user = UserModel(
            id=admin_id,
            username="aaravkuadmin",
            email="admin@projectchimera.me",
            hashed_password=get_password_hash("bmcAdm1@n2274"),
            role=UserRole.ADMIN,
            is_approved=True,
            is_email_verified=True,
            is_phone_verified=True,
            phone_number="+910000000000",
            status=UserStatus.ACTIVE.value,
            plan_tier="ultra",
            rate_limit_rpm=15,
            rate_limit_rpd=999999,
        )
        session.add(admin_user)
        await session.flush()

        # Admin personal workspace
        ws_id = uuid.uuid4().hex
        workspace = WorkspaceModel(
            id=ws_id,
            name="Admin Workspace",
            owner_id=admin_id,
        )
        session.add(workspace)
        await session.flush()

        member = WorkspaceMemberModel(
            workspace_id=ws_id,
            user_id=admin_id,
            role=WorkspaceRole.ADMIN,
        )
        session.add(member)
        await session.commit()

        print("[OK] DB Reset complete! Admin user 'aaravkuadmin' created successfully.")


if __name__ == "__main__":
    asyncio.run(reset_and_seed_admin())
