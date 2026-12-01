import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import EpisodeStatus, ProductionStatus, ProductionType


# --- Episode Schemas ---
class EpisodeBase(BaseModel):
    title: str = Field(..., max_length=200)
    episode_number: int = Field(default=1, ge=1)
    synopsis: str | None = None
    script_summary: str | None = None
    status: EpisodeStatus = EpisodeStatus.DRAFT


class EpisodeCreate(EpisodeBase):
    production_id: uuid.UUID | None = None
    season_id: uuid.UUID | None = None


class EpisodeUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    episode_number: int | None = Field(default=None, ge=1)
    synopsis: str | None = None
    script_summary: str | None = None
    status: EpisodeStatus | None = None


class EpisodeRead(EpisodeBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    production_id: uuid.UUID
    season_id: uuid.UUID | None = None
    created_by_id: uuid.UUID
    created_at: datetime
    updated_at: datetime


# --- Production Schemas ---
class ProductionBase(BaseModel):
    title: str = Field(..., max_length=200)
    description: str | None = None
    production_type: ProductionType = ProductionType.FILM
    status: ProductionStatus = ProductionStatus.PLANNING


class ProductionCreate(ProductionBase):
    slug: str | None = Field(default=None, max_length=220)


class ProductionUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    description: str | None = None
    production_type: ProductionType | None = None
    status: ProductionStatus | None = None


class ProductionRead(ProductionBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    cover_media_id: uuid.UUID | None = None
    created_by_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    episodes: list[EpisodeRead] = []
