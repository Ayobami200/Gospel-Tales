import uuid
from collections.abc import Sequence

from fastapi import HTTPException, status

from app.models.enums import EpisodeStatus, ProductionStatus, ProductionType
from app.models.production import Production
from app.models.script import Episode
from app.modules.productions.repository import ProductionRepository, slugify
from app.modules.productions.schemas import (
    EpisodeCreate,
    EpisodeUpdate,
    ProductionCreate,
    ProductionUpdate,
)


class ProductionService:
    """Business logic for productions and episodes."""

    def __init__(self, repository: ProductionRepository) -> None:
        self.repository = repository

    async def list_productions(
        self,
        skip: int = 0,
        limit: int = 50,
    ) -> Sequence[Production]:
        """List active and planning productions."""
        return await self.repository.list_all(skip=skip, limit=limit)

    async def get_production(self, production_id: uuid.UUID) -> Production:
        """Retrieve production by ID or raise 404."""
        prod = await self.repository.get_by_id(production_id)
        if not prod:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Production '{production_id}' not found",
            )
        return prod

    async def create_production(
        self,
        payload: ProductionCreate,
        creator_id: uuid.UUID,
    ) -> Production:
        """Create a new production with an auto-generated unique slug."""
        base_slug = payload.slug or slugify(payload.title)
        slug = base_slug
        counter = 1

        # Ensure slug uniqueness
        while await self.repository.get_by_slug(slug):
            slug = f"{base_slug}-{counter}"
            counter += 1

        production = Production(
            title=payload.title,
            slug=slug,
            description=payload.description,
            production_type=payload.production_type,
            status=payload.status,
            created_by_id=creator_id,
        )
        return await self.repository.create(production)

    async def update_production(
        self,
        production_id: uuid.UUID,
        payload: ProductionUpdate,
    ) -> Production:
        """Update fields on an existing production."""
        production = await self.get_production(production_id)

        if payload.title is not None:
            production.title = payload.title
        if payload.description is not None:
            production.description = payload.description
        if payload.production_type is not None:
            production.production_type = payload.production_type
        if payload.status is not None:
            production.status = payload.status

        return await self.repository.update(production)

    async def delete_production(self, production_id: uuid.UUID) -> None:
        """Remove a production and all associated resources."""
        await self.get_production(production_id)
        await self.repository.delete(production_id)

    # --- Episode Operations ---
    async def list_episodes(self, production_id: uuid.UUID) -> Sequence[Episode]:
        """List episodes belonging to a production."""
        await self.get_production(production_id)
        return await self.repository.list_episodes(production_id)

    async def create_episode(
        self,
        production_id: uuid.UUID,
        payload: EpisodeCreate,
        creator_id: uuid.UUID,
    ) -> Episode:
        """Add an episode to a production."""
        await self.get_production(production_id)

        # Calculate next episode number if default
        count = await self.repository.count_episodes(production_id)
        ep_number = payload.episode_number if payload.episode_number > count else count + 1

        episode = Episode(
            production_id=production_id,
            season_id=payload.season_id,
            episode_number=ep_number,
            title=payload.title,
            synopsis=payload.synopsis,
            script_summary=payload.script_summary,
            status=payload.status,
            created_by_id=creator_id,
        )
        return await self.repository.create_episode(episode)

    async def update_episode(
        self,
        episode_id: uuid.UUID,
        payload: EpisodeUpdate,
    ) -> Episode:
        """Update an episode."""
        episode = await self.repository.get_episode_by_id(episode_id)
        if not episode:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Episode not found",
            )

        if payload.title is not None:
            episode.title = payload.title
        if payload.episode_number is not None:
            episode.episode_number = payload.episode_number
        if payload.synopsis is not None:
            episode.synopsis = payload.synopsis
        if payload.script_summary is not None:
            episode.script_summary = payload.script_summary
        if payload.status is not None:
            episode.status = payload.status

        return await self.repository.update_episode(episode)

    async def delete_episode(self, episode_id: uuid.UUID) -> None:
        """Delete an episode."""
        episode = await self.repository.get_episode_by_id(episode_id)
        if not episode:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Episode not found",
            )
        await self.repository.delete_episode(episode_id)
