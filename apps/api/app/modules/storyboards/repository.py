import uuid
from collections.abc import Sequence

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.character import Character
from app.models.production import ProductionCharacter
from app.models.script import Scene, SceneCharacter, Shot


class StoryboardRepository:
    """Database repository for scene shots and storyboard prompt composition."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_scene_with_context(self, scene_id: uuid.UUID) -> Scene | None:
        """Load scene with environment, episode, cast links, dialogue entries, and existing shots."""
        stmt = (
            select(Scene)
            .options(
                selectinload(Scene.environment),
                selectinload(Scene.episode),
                selectinload(Scene.character_links).selectinload(SceneCharacter.character),
                selectinload(Scene.dialogue_entries),
                selectinload(Scene.shots),
            )
            .where(Scene.id == scene_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_characters_for_scene(self, scene: Scene) -> Sequence[Character]:
        """
        Resolve Digital Actors for a scene from:
        1. Explicit SceneCharacter picks (including silent characters)
        2. ProductionCharacter role_in_production matching dialogue speaker labels
        3. Fallback Character.name matching dialogue speaker labels
        """
        by_id: dict[uuid.UUID, Character] = {}
        for link in scene.character_links:
            if link.character:
                by_id[link.character.id] = link.character

        speaker_names = list(
            {d.speaker_label.strip().lower() for d in scene.dialogue_entries if d.speaker_label and d.speaker_label.strip()}
        )
        if speaker_names:
            if scene.episode:
                prod_stmt = (
                    select(ProductionCharacter)
                    .options(selectinload(ProductionCharacter.character))
                    .where(
                        ProductionCharacter.production_id == scene.episode.production_id,
                        func.lower(ProductionCharacter.role_in_production).in_(speaker_names),
                    )
                )
                for plink in (await self.session.execute(prod_stmt)).scalars().all():
                    if plink.character:
                        by_id[plink.character.id] = plink.character

            char_stmt = select(Character).where(func.lower(Character.name).in_(speaker_names))
            for ch in (await self.session.execute(char_stmt)).scalars().all():
                by_id.setdefault(ch.id, ch)

        return list(by_id.values())

    async def list_shots_for_scene(self, scene_id: uuid.UUID) -> Sequence[Shot]:
        """List all shots in a scene ordered by shot_number."""
        stmt = (
            select(Shot)
            .where(Shot.scene_id == scene_id)
            .order_by(Shot.shot_number.asc())
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_shots_for_episode(self, episode_id: uuid.UUID) -> Sequence[Shot]:
        """List all shots across all scenes of an episode."""
        stmt = (
            select(Shot)
            .join(Scene, Scene.id == Shot.scene_id)
            .where(Scene.episode_id == episode_id)
            .order_by(Scene.scene_number.asc(), Shot.shot_number.asc())
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_shot(self, shot_id: uuid.UUID) -> Shot | None:
        """Get a single shot by ID."""
        stmt = select(Shot).where(Shot.id == shot_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create_shot(self, shot: Shot) -> Shot:
        """Insert a shot."""
        self.session.add(shot)
        await self.session.flush()
        return shot

    async def update_shot(self, shot: Shot) -> Shot:
        """Flush updates to a shot."""
        await self.session.flush()
        return shot

    async def delete_shot(self, shot_id: uuid.UUID) -> bool:
        """Delete a shot by ID."""
        stmt = delete(Shot).where(Shot.id == shot_id)
        result = await self.session.execute(stmt)
        return result.rowcount > 0

    async def replace_scene_shots(
        self, scene_id: uuid.UUID, shots: list[Shot]
    ) -> list[Shot]:
        """Replace shots for a scene (used by auto-storyboard)."""
        await self.session.execute(delete(Shot).where(Shot.scene_id == scene_id))
        for sh in shots:
            self.session.add(sh)
        await self.session.flush()
        return list(await self.list_shots_for_scene(scene_id))
