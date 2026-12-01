import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import EnvironmentReferenceType


class EnvironmentReferenceRead(BaseModel):
    """Visual reference asset linked to an environment."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    environment_id: uuid.UUID
    media_asset_id: uuid.UUID
    reference_type: EnvironmentReferenceType
    is_primary: bool
    is_approved: bool
    notes: str | None = None
    sort_order: int
    image_url: str | None = None
    created_at: datetime


class EnvironmentBase(BaseModel):
    name: str = Field(..., max_length=150)
    description: str | None = None
    visual_characteristics: str | None = None
    lighting_info: str | None = None
    time_period: str | None = Field(default=None, max_length=120)


class EnvironmentCreate(EnvironmentBase):
    pass


class EnvironmentUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=150)
    description: str | None = None
    visual_characteristics: str | None = None
    lighting_info: str | None = None
    time_period: str | None = Field(default=None, max_length=120)
    is_archived: bool | None = None


class EnvironmentRead(EnvironmentBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    is_archived: bool
    created_by_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    references: list[EnvironmentReferenceRead] = []


class BatchEnvironmentCreate(BaseModel):
    names: list[str] = Field(..., min_length=1)
    production_id: uuid.UUID | None = None
