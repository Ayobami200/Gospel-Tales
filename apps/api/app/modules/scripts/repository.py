import uuid
from collections.abc import Sequence

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.script import DialogueEntry, Episode, Scene, SceneCharacter


class ScriptRepository:
    """Database repository for scenes and dialogue."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_episode(self, episode_id: uuid.UUID) -> Episode | None:
        """Get an episode by ID."""
        stmt = (
            select(Episode)
            .options(
                selectinload(Episode.scenes).selectinload(Scene.dialogue_entries),
            )
            .where(Episode.id == episode_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_scenes_for_episode(
        self, episode_id: uuid.UUID
    ) -> Sequence[Scene]:
        """List scenes belonging to an episode with dialogues and cast links eager-loaded."""
        stmt = (
            select(Scene)
            .options(
                selectinload(Scene.dialogue_entries),
                selectinload(Scene.character_links),
            )
            .where(Scene.episode_id == episode_id)
            .order_by(Scene.scene_number.asc())
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_scene(self, scene_id: uuid.UUID) -> Scene | None:
        """Get a single scene with dialogue entries and cast links."""
        stmt = (
            select(Scene)
            .options(
                selectinload(Scene.dialogue_entries),
                selectinload(Scene.character_links),
            )
            .where(Scene.id == scene_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def set_scene_characters(
        self, scene_id: uuid.UUID, character_ids: list[uuid.UUID]
    ) -> None:
        """Replace explicit SceneCharacter links for a scene."""
        await self.session.execute(
            delete(SceneCharacter).where(SceneCharacter.scene_id == scene_id)
        )
        seen: set[uuid.UUID] = set()
        for cid in character_ids:
            if cid not in seen:
                seen.add(cid)
                self.session.add(SceneCharacter(scene_id=scene_id, character_id=cid))
        await self.session.flush()

    async def create_scene(self, scene: Scene) -> Scene:
        """Create a new scene."""
        self.session.add(scene)
        await self.session.flush()
        return await self.get_scene(scene.id)  # type: ignore[return-value]

    async def update_scene(self, scene: Scene) -> Scene:
        """Update scene details."""
        await self.session.flush()
        return await self.get_scene(scene.id)  # type: ignore[return-value]

    async def delete_scene(self, scene_id: uuid.UUID) -> bool:
        """Delete a scene."""
        stmt = delete(Scene).where(Scene.id == scene_id)
        result = await self.session.execute(stmt)
        return result.rowcount > 0

    async def replace_episode_scenes(
        self, episode_id: uuid.UUID, scenes: list[Scene]
    ) -> list[Scene]:
        """
        Delete old scenes for the episode and insert newly parsed scenes.
        """
        await self.session.execute(delete(Scene).where(Scene.episode_id == episode_id))
        await self.session.flush()
        for sc in scenes:
            self.session.add(sc)
        await self.session.flush()
        return list(await self.list_scenes_for_episode(episode_id))
