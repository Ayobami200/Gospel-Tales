import uuid
from collections.abc import Sequence

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.environment import Environment, EnvironmentReference
from app.models.production import ProductionEnvironment


def _env_ref_options():
    return selectinload(Environment.references).selectinload(EnvironmentReference.media_asset)


class EnvironmentRepository:
    """Database repository for studio locations, sets, and environments."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_all(
        self,
        skip: int = 0,
        limit: int = 50,
        include_archived: bool = False,
    ) -> Sequence[Environment]:
        """List environments ordered alphabetically."""
        stmt = (
            select(Environment)
            .options(_env_ref_options())
            .order_by(Environment.name.asc())
            .offset(skip)
            .limit(limit)
        )
        if not include_archived:
            stmt = stmt.where(Environment.is_archived.is_(False))
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_by_id(self, environment_id: uuid.UUID) -> Environment | None:
        """Get environment by ID."""
        stmt = (
            select(Environment)
            .options(_env_ref_options())
            .where(Environment.id == environment_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_name(self, name: str) -> Environment | None:
        """Get environment by case-insensitive name."""
        stmt = (
            select(Environment)
            .options(_env_ref_options())
            .where(Environment.name.ilike(name))
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create(self, environment: Environment) -> Environment:
        """Create a new environment."""
        self.session.add(environment)
        await self.session.flush()
        return await self.get_by_id(environment.id)  # type: ignore[return-value]

    async def update(self, environment: Environment) -> Environment:
        """Commit updates to an environment."""
        await self.session.flush()
        return await self.get_by_id(environment.id)  # type: ignore[return-value]

    async def delete(self, environment_id: uuid.UUID) -> bool:
        """Delete an environment by ID."""
        stmt = delete(Environment).where(Environment.id == environment_id)
        result = await self.session.execute(stmt)
        return result.rowcount > 0

    async def link_to_production(
        self, production_id: uuid.UUID, environment_id: uuid.UUID
    ) -> None:
        """Link an environment to a production if not already linked."""
        stmt = select(ProductionEnvironment).where(
            ProductionEnvironment.production_id == production_id,
            ProductionEnvironment.environment_id == environment_id,
        )
        existing = (await self.session.execute(stmt)).scalar_one_or_none()
        if not existing:
            self.session.add(
                ProductionEnvironment(
                    production_id=production_id, environment_id=environment_id
                )
            )
            await self.session.flush()

    async def list_for_production(
        self, production_id: uuid.UUID
    ) -> Sequence[Environment]:
        """List environments linked to a production."""
        stmt = (
            select(Environment)
            .options(_env_ref_options())
            .join(
                ProductionEnvironment,
                ProductionEnvironment.environment_id == Environment.id,
            )
            .where(ProductionEnvironment.production_id == production_id)
            .order_by(Environment.name.asc())
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()
