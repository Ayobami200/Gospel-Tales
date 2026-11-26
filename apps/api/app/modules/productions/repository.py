import re
import uuid
from collections.abc import Sequence

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.production import Production, ProductionMember
from app.models.script import Episode


def slugify(text: str) -> str:
    """Generate a clean URL slug from a title."""
    s = text.lower().strip()
    s = re.sub(r"[^\w\s-]", "", s)
    s = re.sub(r"[\s_-]+", "-", s)
    return s.strip("-")


class ProductionRepository:
    """Database repository for productions and episodes."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_all(
        self,
        skip: int = 0,
        limit: int = 50,
    ) -> Sequence[Production]:
        """List productions with ordered timestamps."""
        stmt = (
            select(Production)
            .options(selectinload(Production.episodes))
            .order_by(Production.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_by_id(self, production_id: uuid.UUID) -> Production | None:
        """Get a production by its primary key with episodes eagerly loaded."""
        stmt = (
            select(Production)
            .options(selectinload(Production.episodes))
            .where(Production.id == production_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_slug(self, slug: str) -> Production | None:
        """Get a production by unique slug."""
        stmt = (
            select(Production)
            .options(selectinload(Production.episodes))
            .where(Production.slug == slug)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create(self, production: Production) -> Production:
        """Insert a new production into the database."""
        self.session.add(production)
        await self.session.flush()
        return await self.get_by_id(production.id)  # type: ignore[return-value]

    async def update(self, production: Production) -> Production:
        """Commit updates to an existing production."""
        await self.session.flush()
        return await self.get_by_id(production.id)  # type: ignore[return-value]

    async def delete(self, production_id: uuid.UUID) -> bool:
        """Delete a production by ID."""
        stmt = delete(Production).where(Production.id == production_id)
        result = await self.session.execute(stmt)
        return result.rowcount > 0

    # --- Episode Operations ---
    async def get_episode_by_id(self, episode_id: uuid.UUID) -> Episode | None:
        """Get episode by ID."""
        stmt = select(Episode).where(Episode.id == episode_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_episodes(self, production_id: uuid.UUID) -> Sequence[Episode]:
        """List episodes belonging to a production, ordered by episode_number."""
        stmt = (
            select(Episode)
            .where(Episode.production_id == production_id)
            .order_by(Episode.episode_number.asc())
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def create_episode(self, episode: Episode) -> Episode:
        """Add an episode to a production."""
        self.session.add(episode)
        await self.session.flush()
        return episode

    async def update_episode(self, episode: Episode) -> Episode:
        """Save episode updates."""
        await self.session.flush()
        return episode

    async def delete_episode(self, episode_id: uuid.UUID) -> bool:
        """Delete an episode."""
        stmt = delete(Episode).where(Episode.id == episode_id)
        result = await self.session.execute(stmt)
        return result.rowcount > 0

    async def count_episodes(self, production_id: uuid.UUID) -> int:
        """Count existing episodes in a production."""
        stmt = (
            select(func.count())
            .select_from(Episode)
            .where(Episode.production_id == production_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one() or 0
