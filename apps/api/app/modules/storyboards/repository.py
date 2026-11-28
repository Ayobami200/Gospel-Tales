import uuid
from collections.abc import Sequence

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.character import Character
from app.models.script import Scene, Shot


class StoryboardRepository:
    """Database repository for scene shots and storyboard prompt composition."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_scene_with_context(self, scene_id: uuid.UUID) -> Scene | None:
        """Load scene with environment, dialogue entries, and existing shots."""
        stmt = (
            select(Scene)
            .options(
                selectinload(Scene.environment),
                selectinload(Scene.dialogue_entries),
                selectinload(Scene.shots),
            )
            .where(Scene.id == scene_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_characters_by_names(self, names: list[str]) -> Sequence[Character]:
        """Fetch character bible entries matching speaker names (case-insensitive)."""
        if not names:
            return []
        lowered = [n.strip().lower() for n in names if n.strip()]
        stmt = select(Character).where(func.lower(Character.name).in_(lowered))
        result = await self.session.execute(stmt)
        return result.scalars().all()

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
