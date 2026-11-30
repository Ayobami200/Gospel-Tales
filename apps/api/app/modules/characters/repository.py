import uuid
from collections.abc import Sequence

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.character import Character, CharacterReference, VoiceProfile
from app.models.production import ProductionCharacter


class CharacterRepository:
    """Database repository for characters, voice profiles, and production cast links."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_all(
        self,
        skip: int = 0,
        limit: int = 50,
        include_archived: bool = False,
    ) -> Sequence[Character]:
        """List studio characters with voice profiles and references eager-loaded."""
        stmt = (
            select(Character)
            .options(
                selectinload(Character.default_voice_profile),
                selectinload(Character.references).selectinload(
                    CharacterReference.media_asset
                ),
            )
            .order_by(Character.name.asc())
            .offset(skip)
            .limit(limit)
        )
        if not include_archived:
            stmt = stmt.where(Character.is_archived.is_(False))
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_by_id(self, character_id: uuid.UUID) -> Character | None:
        """Get character by ID."""
        stmt = (
            select(Character)
            .options(
                selectinload(Character.default_voice_profile),
                selectinload(Character.references).selectinload(
                    CharacterReference.media_asset
                ),
            )
            .where(Character.id == character_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_name(self, name: str) -> Character | None:
        """Get character by exact name."""
        stmt = (
            select(Character)
            .options(
                selectinload(Character.default_voice_profile),
                selectinload(Character.references).selectinload(
                    CharacterReference.media_asset
                ),
            )
            .where(Character.name.ilike(name))
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create(self, character: Character) -> Character:
        """Create a new character."""
        self.session.add(character)
        await self.session.flush()
        return await self.get_by_id(character.id)  # type: ignore[return-value]

    async def update(self, character: Character) -> Character:
        """Update an existing character."""
        await self.session.flush()
        return await self.get_by_id(character.id)  # type: ignore[return-value]

    async def delete(self, character_id: uuid.UUID) -> bool:
        """Delete a character."""
        stmt = delete(Character).where(Character.id == character_id)
        result = await self.session.execute(stmt)
        return result.rowcount > 0

    # --- Voice Profiles ---
    async def list_voice_profiles(self) -> Sequence[VoiceProfile]:
        """List all registered voice profiles."""
        stmt = select(VoiceProfile).order_by(VoiceProfile.name.asc())
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def create_voice_profile(self, voice_profile: VoiceProfile) -> VoiceProfile:
        """Register a voice profile."""
        self.session.add(voice_profile)
        await self.session.flush()
        return voice_profile

    # --- Production Cast Links ---
    async def link_character_to_production(
        self, production_id: uuid.UUID, character_id: uuid.UUID
    ) -> None:
        """Link a character to a production cast list if not already linked."""
        stmt = select(ProductionCharacter).where(
            ProductionCharacter.production_id == production_id,
            ProductionCharacter.character_id == character_id,
        )
        existing = (await self.session.execute(stmt)).scalar_one_or_none()
        if not existing:
            link = ProductionCharacter(
                production_id=production_id, character_id=character_id
            )
            self.session.add(link)
            await self.session.flush()

    async def list_characters_for_production(
        self, production_id: uuid.UUID
    ) -> Sequence[Character]:
        """Get all characters linked to a specific production."""
        stmt = (
            select(Character)
            .join(ProductionCharacter, ProductionCharacter.character_id == Character.id)
            .options(
                selectinload(Character.default_voice_profile),
                selectinload(Character.references).selectinload(
                    CharacterReference.media_asset
                ),
            )
            .where(ProductionCharacter.production_id == production_id)
            .order_by(Character.name.asc())
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()
