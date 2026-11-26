import uuid
from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.modules.productions.repository import ProductionRepository
from app.modules.productions.schemas import (
    EpisodeCreate,
    EpisodeRead,
    EpisodeUpdate,
    ProductionCreate,
    ProductionRead,
    ProductionUpdate,
)
from app.modules.productions.service import ProductionService

router = APIRouter()


def get_production_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ProductionService:
    return ProductionService(ProductionRepository(session))


# --- Productions ---
@router.get(
    "",
    response_model=list[ProductionRead],
    summary="List productions",
)
async def list_productions(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ProductionService, Depends(get_production_service)],
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
) -> Sequence[ProductionRead]:
    """Retrieve all accessible studio productions."""
    return await service.list_productions(skip=skip, limit=limit)


@router.post(
    "",
    response_model=ProductionRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new production",
)
async def create_production(
    payload: ProductionCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ProductionService, Depends(get_production_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ProductionRead:
    """Create a new film or series project."""
    prod = await service.create_production(payload, creator_id=current_user.id)
    await session.commit()
    return prod


@router.get(
    "/{production_id}",
    response_model=ProductionRead,
    summary="Get production details",
)
async def get_production(
    production_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ProductionService, Depends(get_production_service)],
) -> ProductionRead:
    """Retrieve production metadata and episodes by ID."""
    return await service.get_production(production_id)


@router.patch(
    "/{production_id}",
    response_model=ProductionRead,
    summary="Update production",
)
async def update_production(
    production_id: uuid.UUID,
    payload: ProductionUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ProductionService, Depends(get_production_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ProductionRead:
    """Update title, status, or type of a production."""
    prod = await service.update_production(production_id, payload)
    await session.commit()
    return prod


@router.delete(
    "/{production_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete production",
)
async def delete_production(
    production_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ProductionService, Depends(get_production_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Delete a production."""
    await service.delete_production(production_id)
    await session.commit()


# --- Episodes ---
@router.get(
    "/{production_id}/episodes",
    response_model=list[EpisodeRead],
    summary="List episodes in production",
)
async def list_episodes(
    production_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ProductionService, Depends(get_production_service)],
) -> Sequence[EpisodeRead]:
    """List all episodes in order."""
    return await service.list_episodes(production_id)


@router.post(
    "/{production_id}/episodes",
    response_model=EpisodeRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create episode in production",
)
async def create_episode(
    production_id: uuid.UUID,
    payload: EpisodeCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ProductionService, Depends(get_production_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> EpisodeRead:
    """Create a new episode for a film or series."""
    ep = await service.create_episode(production_id, payload, creator_id=current_user.id)
    await session.commit()
    return ep


@router.patch(
    "/episodes/{episode_id}",
    response_model=EpisodeRead,
    summary="Update episode",
)
async def update_episode(
    episode_id: uuid.UUID,
    payload: EpisodeUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ProductionService, Depends(get_production_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> EpisodeRead:
    """Update title, status, or synopsis of an episode."""
    ep = await service.update_episode(episode_id, payload)
    await session.commit()
    return ep


@router.delete(
    "/episodes/{episode_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete episode",
)
async def delete_episode(
    episode_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ProductionService, Depends(get_production_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Delete an episode."""
    await service.delete_episode(episode_id)
    await session.commit()
