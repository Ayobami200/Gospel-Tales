import uuid
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import SceneStatus


# --- Dialogue Schemas ---
class DialogueEntryBase(BaseModel):
    speaker_label: str = Field(..., max_length=150)
    text: str
    emotion: str | None = None
    delivery_notes: str | None = None
    line_order: int = Field(default=1, ge=1)


class DialogueEntryCreate(DialogueEntryBase):
    character_id: uuid.UUID | None = None


class DialogueEntryRead(DialogueEntryBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    scene_id: uuid.UUID
    character_id: uuid.UUID | None = None
    audio_media_asset_id: uuid.UUID | None = None
    audio_url: str | None = None
    created_at: datetime
    updated_at: datetime


# --- Scene Schemas ---
class SceneBase(BaseModel):
    title: str = Field(..., max_length=200)
    scene_number: int = Field(default=1, ge=1)
    description: str | None = None
    action: str | None = None
    emotional_tone: str | None = None
    camera_instructions: str | None = None
    lighting_instructions: str | None = None
    audio_instructions: str | None = None
    generation_notes: str | None = None
    rendered_video_url: str | None = None
    status: SceneStatus = SceneStatus.DRAFT


class SceneCreate(SceneBase):
    episode_id: uuid.UUID
    environment_id: uuid.UUID | None = None
    dialogue_entries: list[DialogueEntryCreate] = []


class SceneUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    scene_number: int | None = Field(default=None, ge=1)
    environment_id: uuid.UUID | None = None
    description: str | None = None
    action: str | None = None
    emotional_tone: str | None = None
    camera_instructions: str | None = None
    lighting_instructions: str | None = None
    audio_instructions: str | None = None
    generation_notes: str | None = None
    status: SceneStatus | None = None
    character_ids: list[uuid.UUID] | None = None


class SceneRead(SceneBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    episode_id: uuid.UUID
    environment_id: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime
    dialogue_entries: list[DialogueEntryRead] = []
    character_ids: list[uuid.UUID] = []


# --- Screenplay Breakdown Schemas ---
class ParsedDialogue(BaseModel):
    speaker: str
    text: str
    parenthetical: str | None = None


class ParsedScene(BaseModel):
    scene_number: int
    heading: str  # e.g., "INT. SHEPHERD TENT - NIGHT"
    action: str = ""
    emotional_tone: str = "Neutral"
    characters_detected: list[str] = []
    dialogues: list[ParsedDialogue] = []


class ScriptParseRequest(BaseModel):
    script_text: str = Field(..., min_length=10)


class ScriptParseResponse(BaseModel):
    total_scenes: int
    scenes: list[ParsedScene]
    detected_characters: list[str]
