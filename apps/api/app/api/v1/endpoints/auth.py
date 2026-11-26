from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import TokenPayload, get_current_user_token
from app.db.session import get_db
from app.modules.users.repository import UserRepository
from app.modules.users.schemas import UserRead, UserSyncRequest
from app.modules.users.service import UserService

router = APIRouter()


@router.post(
    "/sync",
    response_model=UserRead,
    status_code=status.HTTP_200_OK,
    summary="Synchronize Supabase user into GospelTales",
)
async def sync_user(
    payload: UserSyncRequest,
    token: Annotated[TokenPayload, Depends(get_current_user_token)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> UserRead:
    """
    Called by the client upon authentication.
    Syncs the Supabase user profile to the local database.
    Assigns SUPER_ADMIN if this is the first user in the database.
    """
    service = UserService(UserRepository(session))
    user = await service.sync_supabase_user(token.sub, payload)
    await session.commit()
    return UserRead.model_validate(user)
