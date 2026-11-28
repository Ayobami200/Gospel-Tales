import uuid
from collections.abc import Sequence

from fastapi import HTTPException, status

from app.models.character import Character, VoiceProfile
from app.modules.characters.repository import CharacterRepository
from app.modules.characters.schemas import (
    BatchCharacterCreate,
    CharacterCreate,
    CharacterUpdate,
    VoiceProfileCreate,
)


class CharacterService:
    """Business logic for characters, voice profiles, and cast management."""

    def __init__(self, repository: CharacterRepository) -> None:
        self.repository = repository

    async def list_characters(
        self,
        skip: int = 0,
        limit: int = 50,
        include_archived: bool = False,
    ) -> Sequence[Character]:
        """List characters in the studio bible."""
        return await self.repository.list_all(
            skip=skip, limit=limit, include_archived=include_archived
        )

    async def get_character(self, character_id: uuid.UUID) -> Character:
        """Get character by ID or 404."""
        char = await self.repository.get_by_id(character_id)
        if not char:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Character '{character_id}' not found",
            )
        return char

    async def create_character(
        self, payload: CharacterCreate, creator_id: uuid.UUID
    ) -> Character:
        """Create a new character in the bible."""
        existing = await self.repository.get_by_name(payload.name)
        if existing:
            return existing

        character = Character(
            name=payload.name.strip(),
            description=payload.description,
            biography=payload.biography,
            personality=payload.personality,
            age_description=payload.age_description,
            physical_appearance=payload.physical_appearance,
            default_voice_profile_id=payload.default_voice_profile_id,
            created_by_id=creator_id,
        )
        return await self.repository.create(character)

    async def batch_create_or_link(
        self, payload: BatchCharacterCreate, creator_id: uuid.UUID
    ) -> list[Character]:
        """
        Batch creates characters from screenplay detection and optionally
        links them to a production.
        """
        result_chars: list[Character] = []
        for raw_name in payload.names:
            clean_name = raw_name.strip()
            if not clean_name:
                continue

            char = await self.repository.get_by_name(clean_name)
            if not char:
                char = Character(
                    name=clean_name,
                    description=f"Auto-imported cast member: {clean_name}",
                    created_by_id=creator_id,
                )
                char = await self.repository.create(char)

            if payload.production_id:
                await self.repository.link_character_to_production(
                    payload.production_id, char.id
                )

            result_chars.append(char)
        return result_chars

    async def update_character(
        self, character_id: uuid.UUID, payload: CharacterUpdate
    ) -> Character:
        """Update character details or voice assignment."""
        char = await self.get_character(character_id)

        if payload.name is not None:
            char.name = payload.name.strip()
        if payload.description is not None:
            char.description = payload.description
        if payload.biography is not None:
            char.biography = payload.biography
        if payload.personality is not None:
            char.personality = payload.personality
        if payload.age_description is not None:
            char.age_description = payload.age_description
        if payload.physical_appearance is not None:
            char.physical_appearance = payload.physical_appearance
        if payload.default_voice_profile_id is not None:
            char.default_voice_profile_id = payload.default_voice_profile_id
        if payload.is_archived is not None:
            char.is_archived = payload.is_archived

        return await self.repository.update(char)

    async def delete_character(self, character_id: uuid.UUID) -> None:
        """Delete a character."""
        await self.get_character(character_id)
        await self.repository.delete(character_id)

    # --- Voice Profiles ---
    async def list_voice_profiles(self) -> Sequence[VoiceProfile]:
        """List voice profiles."""
        return await self.repository.list_voice_profiles()

    async def create_voice_profile(
        self, payload: VoiceProfileCreate, creator_id: uuid.UUID
    ) -> VoiceProfile:
        """Create a voice profile."""
        vp = VoiceProfile(
            name=payload.name.strip(),
            provider=payload.provider,
            provider_voice_id=payload.provider_voice_id,
            tone_description=payload.tone_description,
            language=payload.language,
            created_by_id=creator_id,
        )
        return await self.repository.create_voice_profile(vp)

    async def list_characters_for_production(
        self, production_id: uuid.UUID
    ) -> Sequence[Character]:
        """List cast members linked to a production."""
        return await self.repository.list_characters_for_production(production_id)
