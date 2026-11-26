from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr

from app.models.enums import RoleKey


class RoleRead(BaseModel):
    """Schema for role details."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    key: RoleKey
    name: str
    description: str | None


class UserBase(BaseModel):
    """Base user fields."""

    email: EmailStr
    full_name: str
    avatar_key: str | None = None


class UserSyncRequest(UserBase):
    """Payload sent by client on login to sync Supabase user profile."""

    pass


class UserRead(UserBase):
    """User profile response with role details."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    supabase_user_id: UUID
    is_active: bool
    role: RoleRead
    created_at: datetime
    updated_at: datetime


class UserRoleUpdate(BaseModel):
    """Payload to update a user's global role."""

    role_key: RoleKey
