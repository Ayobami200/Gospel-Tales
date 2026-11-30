import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import CharacterReferenceType


# --- Character Reference Schemas ---
class CharacterReferenceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    character_id: uuid.UUID
    media_asset_id: uuid.UUID
    reference_type: CharacterReferenceType
    is_primary: bool
    notes: str | None = None
    image_url: str | None = None
    created_at: datetime


# --- Voice Profile Schemas ---
class VoiceProfileBase(BaseModel):
    name: str = Field(..., max_length=150)
    provider: str = Field(default="elevenlabs", max_length=80)
    provider_voice_id: str | None = Field(default=None, max_length=200)
    tone_description: str | None = None
    language: str = Field(default="en", max_length=32)


class VoiceProfileCreate(VoiceProfileBase):
    pass


class VoiceProfileRead(VoiceProfileBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    sample_media_id: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime


# --- Character Schemas ---
class CharacterBase(BaseModel):
    name: str = Field(..., max_length=150)
    description: str | None = None
    biography: str | None = None
    personality: str | None = None
    age_description: str | None = Field(default=None, max_length=120)
    physical_appearance: str | None = None


class CharacterCreate(CharacterBase):
    default_voice_profile_id: uuid.UUID | None = None


class CharacterUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=150)
    description: str | None = None
    biography: str | None = None
    personality: str | None = None
    age_description: str | None = Field(default=None, max_length=120)
    physical_appearance: str | None = None
    default_voice_profile_id: uuid.UUID | None = None
    is_archived: bool | None = None


class CharacterRead(CharacterBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    default_voice_profile_id: uuid.UUID | None = None
    default_voice_profile: VoiceProfileRead | None = None
    references: list[CharacterReferenceRead] = []
    is_archived: bool
    created_by_id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class BatchCharacterCreate(BaseModel):
    names: list[str] = Field(..., min_length=1)
    production_id: uuid.UUID | None = None
