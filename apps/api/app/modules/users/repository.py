from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.enums import RoleKey
from app.models.user import Role, User


class UserRepository:
    """Database access layer for users and roles."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_id(self, user_id: UUID) -> User | None:
        """Fetch user by primary key with role eagerly loaded."""
        stmt = (
            select(User)
            .options(selectinload(User.role))
            .where(User.id == user_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_supabase_id(self, supabase_user_id: UUID) -> User | None:
        """Fetch user by Supabase auth UUID with role eagerly loaded."""
        stmt = (
            select(User)
            .options(selectinload(User.role))
            .where(User.supabase_user_id == supabase_user_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> User | None:
        """Fetch user by email address."""
        stmt = select(User).options(selectinload(User.role)).where(User.email == email)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_all(self, skip: int = 0, limit: int = 50) -> Sequence[User]:
        """List active and inactive users with pagination."""
        stmt = (
            select(User)
            .options(selectinload(User.role))
            .order_by(User.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def count_users(self) -> int:
        """Count total registered users."""
        stmt = select(User.id)
        result = await self.session.execute(stmt)
        return len(result.all())

    async def get_role_by_key(self, key: RoleKey) -> Role | None:
        """Fetch role record by enum key."""
        stmt = select(Role).where(Role.key == key)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create(self, user: User) -> User:
        """Persist a new user."""
        self.session.add(user)
        await self.session.flush()
        await self.session.refresh(user, attribute_names=["role"])
        return user

    async def update(self, user: User) -> User:
        """Flush changes to an existing user."""
        await self.session.flush()
        await self.session.refresh(user, attribute_names=["role"])
        return user
