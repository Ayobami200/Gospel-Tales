import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ShotBase(BaseModel):
    shot_number: int = Field(default=1, ge=1)
    shot_type: str = Field(default="Medium Shot", max_length=80)
    camera_angle: str | None = Field(default=None, max_length=120)
    camera_movement: str | None = Field(default=None, max_length=120)
    visual_description: str | None = None
    compiled_prompt: str | None = None
    duration_seconds: float | None = Field(default=4.0, ge=0.5, le=120.0)
    notes: str | None = None


class ShotCreate(ShotBase):
    pass


class ShotUpdate(BaseModel):
    shot_number: int | None = Field(default=None, ge=1)
    shot_type: str | None = Field(default=None, max_length=80)
    camera_angle: str | None = Field(default=None, max_length=120)
    camera_movement: str | None = Field(default=None, max_length=120)
    visual_description: str | None = None
    compiled_prompt: str | None = None
    duration_seconds: float | None = Field(default=None, ge=0.5, le=120.0)
    notes: str | None = None


class ShotRead(ShotBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    scene_id: uuid.UUID
    media_asset_id: uuid.UUID | None = None
    rendered_image_url: str | None = None
    created_at: datetime
    updated_at: datetime
