import uuid
from collections.abc import Sequence
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt.exceptions import ExpiredSignatureError, InvalidTokenError
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.session import get_db
from app.models.enums import RoleKey
from app.models.user import User
from app.modules.users.repository import UserRepository

security = HTTPBearer(auto_error=False)


class TokenPayload(BaseModel):
    """Payload decoded from Supabase JWT."""

    sub: uuid.UUID
    email: str | None = None
    role: str | None = None
    aud: str | None = None
    exp: int | None = None


def decode_supabase_token(token: str) -> TokenPayload:
    """
    Verify and decode a Supabase Auth JWT.
    Supports local dev mock tokens or HMAC-SHA256 signed Supabase tokens.
    """
    settings = get_settings()

    try:
        # Decode and verify with secret
        payload_data = jwt.decode(
            token,
            settings.SUPABASE_JWT_SECRET,
            algorithms=[settings.SUPABASE_JWT_ALGORITHM],
            options={"verify_aud": False},
        )
        return TokenPayload(**payload_data)
    except ExpiredSignatureError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        ) from e
    except InvalidTokenError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token signature",
            headers={"WWW-Authenticate": "Bearer"},
        ) from e


async def get_current_user_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Security(security)],
) -> TokenPayload:
    """Dependency that extracts and validates the Bearer token."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return decode_supabase_token(credentials.credentials)


async def get_current_user(
    token_payload: Annotated[TokenPayload, Depends(get_current_user_token)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    """
    Dependency that resolves the active User from the database using token sub (UUID).
    Raises 401 if user profile is not yet created/synced, or 403 if deactivated.
    """
    repo = UserRepository(session)
    user = await repo.get_by_supabase_id(token_payload.sub)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User profile not registered. Please sync account.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated",
        )

    return user


class RoleChecker:
    """
    Reusable dependency for Role-Based Access Control.
    super_admin is ALWAYS permitted.
    """

    def __init__(self, allowed_roles: Sequence[RoleKey]) -> None:
        self.allowed_roles = set(allowed_roles)

    def __call__(self, user: Annotated[User, Depends(get_current_user)]) -> User:
        # super_admin has universal access
        if user.role.key == RoleKey.SUPER_ADMIN:
            return user

        if user.role.key not in self.allowed_roles:
            role_names = [r.value for r in self.allowed_roles]
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission denied: Requires one of {role_names}",
            )
        return user


def require_roles(*roles: RoleKey) -> RoleChecker:
    """Factory for requiring specific global roles."""
    return RoleChecker(roles)
