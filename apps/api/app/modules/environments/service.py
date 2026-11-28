import uuid
from collections.abc import Sequence

from fastapi import HTTPException, status

from app.models.environment import Environment
from app.modules.environments.repository import EnvironmentRepository
from app.modules.environments.schemas import (
    BatchEnvironmentCreate,
    EnvironmentCreate,
    EnvironmentUpdate,
)


class EnvironmentService:
    """Business logic for reusable environments and locations."""

    def __init__(self, repository: EnvironmentRepository) -> None:
        self.repository = repository

    async def list_environments(
        self,
        skip: int = 0,
        limit: int = 50,
        include_archived: bool = False,
    ) -> Sequence[Environment]:
        """List studio environments."""
        return await self.repository.list_all(
            skip=skip, limit=limit, include_archived=include_archived
        )

    async def get_environment(self, environment_id: uuid.UUID) -> Environment:
        """Retrieve an environment by ID or raise 404."""
        env = await self.repository.get_by_id(environment_id)
        if not env:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Environment '{environment_id}' not found",
            )
        return env

    async def create_environment(
        self, payload: EnvironmentCreate, creator_id: uuid.UUID
    ) -> Environment:
        """Create a new environment or return existing match by name."""
        existing = await self.repository.get_by_name(payload.name.strip())
        if existing:
            return existing

        env = Environment(
            name=payload.name.strip(),
            description=payload.description,
            visual_characteristics=payload.visual_characteristics,
            lighting_info=payload.lighting_info,
            time_period=payload.time_period,
            created_by_id=creator_id,
        )
        return await self.repository.create(env)

    async def batch_create_or_link(
        self, payload: BatchEnvironmentCreate, creator_id: uuid.UUID
    ) -> list[Environment]:
        """Batch create environments from screenplay headings and link to production."""
        results: list[Environment] = []
        for raw_name in payload.names:
            clean_name = raw_name.strip()
            if not clean_name:
                continue

            env = await self.repository.get_by_name(clean_name)
            if not env:
                env = Environment(
                    name=clean_name,
                    description=f"Auto-imported location from screenplay: {clean_name}",
                    created_by_id=creator_id,
                )
                env = await self.repository.create(env)

            if payload.production_id:
                await self.repository.link_to_production(
                    payload.production_id, env.id
                )
            results.append(env)
        return results

    async def update_environment(
        self, environment_id: uuid.UUID, payload: EnvironmentUpdate
    ) -> Environment:
        """Update fields on an existing environment."""
        env = await self.get_environment(environment_id)

        if payload.name is not None:
            env.name = payload.name.strip()
        if payload.description is not None:
            env.description = payload.description
        if payload.visual_characteristics is not None:
            env.visual_characteristics = payload.visual_characteristics
        if payload.lighting_info is not None:
            env.lighting_info = payload.lighting_info
        if payload.time_period is not None:
            env.time_period = payload.time_period
        if payload.is_archived is not None:
            env.is_archived = payload.is_archived

        return await self.repository.update(env)

    async def delete_environment(self, environment_id: uuid.UUID) -> None:
        """Delete an environment."""
        await self.get_environment(environment_id)
        await self.repository.delete(environment_id)

    async def list_for_production(
        self, production_id: uuid.UUID
    ) -> Sequence[Environment]:
        """List environments linked to a production."""
        return await self.repository.list_for_production(production_id)
