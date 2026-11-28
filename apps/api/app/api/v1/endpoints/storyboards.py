import uuid
from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.modules.storyboards.repository import StoryboardRepository
from app.modules.storyboards.schemas import ShotCreate, ShotRead, ShotUpdate
from app.modules.storyboards.service import StoryboardService

router = APIRouter()


def get_storyboard_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> StoryboardService:
    return StoryboardService(StoryboardRepository(session))


@router.get(
    "/episodes/{episode_id}/shots",
    response_model=list[ShotRead],
    summary="List all storyboard shots in an episode",
)
async def list_episode_shots(
    episode_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[StoryboardService, Depends(get_storyboard_service)],
) -> Sequence[ShotRead]:
    """Retrieve all shots across scenes in an episode."""
    return await service.list_episode_shots(episode_id)


@router.get(
    "/scenes/{scene_id}/shots",
    response_model=list[ShotRead],
    summary="List storyboard shots for a scene",
)
async def list_scene_shots(
    scene_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[StoryboardService, Depends(get_storyboard_service)],
) -> Sequence[ShotRead]:
    """List shots in a scene ordered by shot_number."""
    return await service.list_scene_shots(scene_id)


@router.post(
    "/scenes/{scene_id}/shots",
    response_model=ShotRead,
    status_code=status.HTTP_201_CREATED,
    summary="Add a storyboard shot to a scene",
)
async def create_shot(
    scene_id: uuid.UUID,
    payload: ShotCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[StoryboardService, Depends(get_storyboard_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ShotRead:
    """Create a shot and auto-compile its AI prompt."""
    shot = await service.create_shot(scene_id, payload)
    await session.commit()
    return shot


@router.post(
    "/scenes/{scene_id}/auto-generate",
    response_model=list[ShotRead],
    status_code=status.HTTP_201_CREATED,
    summary="Auto-generate a 3-shot storyboard sequence for a scene",
)
async def auto_generate_storyboard(
    scene_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[StoryboardService, Depends(get_storyboard_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> Sequence[ShotRead]:
    """Generate establishing, medium, and close-up shots with compiled prompts."""
    shots = await service.auto_generate_scene_storyboard(scene_id)
    await session.commit()
    return shots


@router.patch(
    "/shots/{shot_id}",
    response_model=ShotRead,
    summary="Update a storyboard shot",
)
async def update_shot(
    shot_id: uuid.UUID,
    payload: ShotUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[StoryboardService, Depends(get_storyboard_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ShotRead:
    """Update shot framing, camera movement, or compiled prompt."""
    shot = await service.update_shot(shot_id, payload)
    await session.commit()
    return shot


@router.delete(
    "/shots/{shot_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a storyboard shot",
)
async def delete_shot(
    shot_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[StoryboardService, Depends(get_storyboard_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Remove a shot from a scene."""
    await service.delete_shot(shot_id)
    await session.commit()
