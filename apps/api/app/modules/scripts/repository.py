import uuid
from collections.abc import Sequence

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.script import DialogueEntry, Episode, Scene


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
        """List scenes belonging to an episode with dialogues eager-loaded."""
        stmt = (
            select(Scene)
            .options(selectinload(Scene.dialogue_entries))
            .where(Scene.episode_id == episode_id)
            .order_by(Scene.scene_number.asc())
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_scene(self, scene_id: uuid.UUID) -> Scene | None:
        """Get a single scene with dialogue entries."""
        stmt = (
            select(Scene)
            .options(selectinload(Scene.dialogue_entries))
            .where(Scene.id == scene_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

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
        await self.session.execute(delete(Scene).where(Scene.id.in_(
            select(Scene.id).where(Scene.episode_id == episode_id)
        )))
        for sc in scenes:
            self.session.add(sc)
        await self.session.flush()
        return list(await self.list_scenes_for_episode(episode_id))
