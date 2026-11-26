from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, require_roles
from app.db.session import get_db
from app.models.enums import RoleKey
from app.models.user import User
from app.modules.users.repository import UserRepository
from app.modules.users.schemas import UserRead, UserRoleUpdate
from app.modules.users.service import UserService

router = APIRouter()


@router.get("/me", response_model=UserRead, summary="Get current authenticated user profile")
async def get_my_profile(
    current_user: Annotated[User, Depends(get_current_user)],
) -> UserRead:
    """Return the profile and role of the currently authenticated user."""
    return UserRead.model_validate(current_user)


@router.get(
    "",
    response_model=list[UserRead],
    summary="List all studio team members",
    dependencies=[Depends(require_roles(RoleKey.SUPER_ADMIN, RoleKey.PRODUCTION_MANAGER))],
)
async def list_users(
    session: Annotated[AsyncSession, Depends(get_db)],
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
) -> list[UserRead]:
    """List team members. Accessible by super_admin and production_manager."""
    service = UserService(UserRepository(session))
    users = await service.list_users(skip=skip, limit=limit)
    return [UserRead.model_validate(u) for u in users]


@router.patch(
    "/{user_id}/role",
    response_model=UserRead,
    summary="Update a user's role",
    dependencies=[Depends(require_roles(RoleKey.SUPER_ADMIN))],
)
async def update_user_role(
    user_id: UUID,
    payload: UserRoleUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> UserRead:
    """Update user role. Restricted to super_admin."""
    service = UserService(UserRepository(session))
    updated_user = await service.update_user_role(user_id, payload.role_key)
    await session.commit()
    return UserRead.model_validate(updated_user)
