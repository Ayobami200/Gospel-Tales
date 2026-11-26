from collections.abc import Sequence
from uuid import UUID

from fastapi import HTTPException, status

from app.models.enums import RoleKey
from app.models.user import User
from app.modules.users.repository import UserRepository
from app.modules.users.schemas import UserSyncRequest


class UserService:
    """Business logic for user profile management and Supabase sync."""

    def __init__(self, repository: UserRepository) -> None:
        self.repository = repository

    async def sync_supabase_user(
        self,
        supabase_user_id: UUID,
        payload: UserSyncRequest,
    ) -> User:
        """
        Synchronize a Supabase-authenticated user with our local user profile.
        If the user doesn't exist:
          - If they are the first user in the database, automatically assign SUPER_ADMIN.
          - Otherwise, assign the default REVIEWER role.
        If they exist, update their mutable fields (full_name, avatar_key).
        """
        user = await self.repository.get_by_supabase_id(supabase_user_id)

        if user is None:
            # Check if this is the very first user in the system
            user_count = await self.repository.count_users()
            assigned_role_key = (
                RoleKey.SUPER_ADMIN if user_count == 0 else RoleKey.REVIEWER
            )

            role = await self.repository.get_role_by_key(assigned_role_key)
            if not role:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail=f"Standard role '{assigned_role_key}' not found. Run seed script.",
                )

            user = User(
                supabase_user_id=supabase_user_id,
                email=payload.email,
                full_name=payload.full_name,
                avatar_key=payload.avatar_key,
                role_id=role.id,
                is_active=True,
            )
            created_user = await self.repository.create(user)
            return await self.get_by_id(created_user.id)

        # Existing user: keep name & avatar synced
        user.full_name = payload.full_name
        if payload.avatar_key is not None:
            user.avatar_key = payload.avatar_key

        return await self.repository.update(user)

    async def get_by_id(self, user_id: UUID) -> User:
        """Get user by ID or raise 404."""
        user = await self.repository.get_by_id(user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )
        return user

    async def list_users(self, skip: int = 0, limit: int = 50) -> Sequence[User]:
        """List users with pagination."""
        return await self.repository.list_all(skip=skip, limit=limit)

    async def update_user_role(self, user_id: UUID, role_key: RoleKey) -> User:
        """Change a user's global role."""
        user = await self.get_by_id(user_id)
        role = await self.repository.get_role_by_key(role_key)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Role '{role_key}' does not exist",
            )

        user.role_id = role.id
        await self.repository.update(user)
        return await self.repository.get_by_id(user.id)  # type: ignore[return-value]
