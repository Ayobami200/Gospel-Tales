import uuid
from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.modules.characters.repository import CharacterRepository
from app.modules.characters.schemas import (
    BatchCharacterCreate,
    CharacterCreate,
    CharacterRead,
    CharacterUpdate,
    VoiceProfileCreate,
    VoiceProfileRead,
)
from app.modules.characters.service import CharacterService

router = APIRouter()


def get_character_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> CharacterService:
    return CharacterService(CharacterRepository(session))


# --- Characters ---
@router.get(
    "",
    response_model=list[CharacterRead],
    summary="List characters in Character Bible",
)
async def list_characters(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    include_archived: bool = Query(False),
) -> Sequence[CharacterRead]:
    """List studio character profiles."""
    return await service.list_characters(
        skip=skip, limit=limit, include_archived=include_archived
    )


@router.post(
    "",
    response_model=CharacterRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new character",
)
async def create_character(
    payload: CharacterCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> CharacterRead:
    """Create a new character profile in the bible."""
    char = await service.create_character(payload, creator_id=current_user.id)
    await session.commit()
    return char


@router.post(
    "/batch",
    response_model=list[CharacterRead],
    status_code=status.HTTP_201_CREATED,
    summary="Batch import characters from script or cast list",
)
async def batch_create_characters(
    payload: BatchCharacterCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> Sequence[CharacterRead]:
    """Auto-create characters from screenplay character cues and link to production."""
    chars = await service.batch_create_or_link(payload, creator_id=current_user.id)
    await session.commit()
    return chars


@router.get(
    "/production/{production_id}",
    response_model=list[CharacterRead],
    summary="Get characters linked to a production",
)
async def list_production_characters(
    production_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
) -> Sequence[CharacterRead]:
    """List cast members linked to a specific production."""
    return await service.list_characters_for_production(production_id)


@router.get(
    "/{character_id}",
    response_model=CharacterRead,
    summary="Get character details",
)
async def get_character(
    character_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
) -> CharacterRead:
    """Retrieve full character profile."""
    return await service.get_character(character_id)


@router.patch(
    "/{character_id}",
    response_model=CharacterRead,
    summary="Update character details",
)
async def update_character(
    character_id: uuid.UUID,
    payload: CharacterUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> CharacterRead:
    """Update appearance, personality, or voice profile for a character."""
    char = await service.update_character(character_id, payload)
    await session.commit()
    return char


@router.delete(
    "/{character_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a character",
)
async def delete_character(
    character_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Remove a character from the studio bible."""
    await service.delete_character(character_id)
    await session.commit()


# --- Voice Profiles ---
@router.get(
    "/voices/all",
    response_model=list[VoiceProfileRead],
    summary="List voice profiles",
)
async def list_voice_profiles(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
) -> Sequence[VoiceProfileRead]:
    """List all configured TTS voice models."""
    return await service.list_voice_profiles()


@router.post(
    "/voices",
    response_model=VoiceProfileRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a voice profile",
)
async def create_voice_profile(
    payload: VoiceProfileCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> VoiceProfileRead:
    """Register a new voice profile for character speech."""
    vp = await service.create_voice_profile(payload, creator_id=current_user.id)
    await session.commit()
    return vp
