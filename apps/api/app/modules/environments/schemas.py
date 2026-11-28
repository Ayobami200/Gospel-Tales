import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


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


class BatchEnvironmentCreate(BaseModel):
    names: list[str] = Field(..., min_length=1)
    production_id: uuid.UUID | None = None
