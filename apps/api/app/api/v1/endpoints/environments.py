import uuid
from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.modules.environments.repository import EnvironmentRepository
from app.modules.environments.schemas import (
    BatchEnvironmentCreate,
    EnvironmentCreate,
    EnvironmentRead,
    EnvironmentUpdate,
)
from app.modules.environments.service import EnvironmentService

router = APIRouter()


def get_environment_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> EnvironmentService:
    return EnvironmentService(EnvironmentRepository(session))


@router.get(
    "",
    response_model=list[EnvironmentRead],
    summary="List environments in Locations Bible",
)
async def list_environments(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    include_archived: bool = Query(False),
) -> Sequence[EnvironmentRead]:
    """List studio locations and backdrops."""
    return await service.list_environments(
        skip=skip, limit=limit, include_archived=include_archived
    )


@router.post(
    "",
    response_model=EnvironmentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new environment",
)
async def create_environment(
    payload: EnvironmentCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> EnvironmentRead:
    """Create a reusable environment/location profile."""
    env = await service.create_environment(payload, creator_id=current_user.id)
    await session.commit()
    return env


@router.post(
    "/batch",
    response_model=list[EnvironmentRead],
    status_code=status.HTTP_201_CREATED,
    summary="Batch import environments from screenplay headings",
)
async def batch_create_environments(
    payload: BatchEnvironmentCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> Sequence[EnvironmentRead]:
    """Auto-create environments from scene headings and link to production."""
    envs = await service.batch_create_or_link(payload, creator_id=current_user.id)
    await session.commit()
    return envs


@router.get(
    "/production/{production_id}",
    response_model=list[EnvironmentRead],
    summary="Get environments linked to a production",
)
async def list_production_environments(
    production_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
) -> Sequence[EnvironmentRead]:
    """List environments linked to a specific production."""
    return await service.list_for_production(production_id)


@router.get(
    "/{environment_id}",
    response_model=EnvironmentRead,
    summary="Get environment details",
)
async def get_environment(
    environment_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
) -> EnvironmentRead:
    """Retrieve full environment profile."""
    return await service.get_environment(environment_id)


@router.patch(
    "/{environment_id}",
    response_model=EnvironmentRead,
    summary="Update environment details",
)
async def update_environment(
    environment_id: uuid.UUID,
    payload: EnvironmentUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> EnvironmentRead:
    """Update visual characteristics, lighting, or time period."""
    env = await service.update_environment(environment_id, payload)
    await session.commit()
    return env


@router.delete(
    "/{environment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an environment",
)
async def delete_environment(
    environment_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Delete an environment from the studio bible."""
    await service.delete_environment(environment_id)
    await session.commit()
