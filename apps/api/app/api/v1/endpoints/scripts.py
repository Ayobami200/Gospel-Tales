import uuid
from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.modules.scripts.repository import ScriptRepository
from app.modules.scripts.schemas import (
    SceneRead,
    SceneUpdate,
    ScriptParseRequest,
    ScriptParseResponse,
)
from app.modules.scripts.service import ScriptService

router = APIRouter()


def get_script_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ScriptService:
    return ScriptService(ScriptRepository(session))


@router.post(
    "/parse",
    response_model=ScriptParseResponse,
    summary="Parse raw screenplay text without saving",
)
async def parse_script(
    payload: ScriptParseRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScriptService, Depends(get_script_service)],
) -> ScriptParseResponse:
    """
    Simulate screenplay breakdown to review detected scenes and characters.
    """
    return await service.parse_script_text(payload)


@router.post(
    "/episodes/{episode_id}/breakdown",
    response_model=list[SceneRead],
    status_code=status.HTTP_201_CREATED,
    summary="Parse script and populate episode scenes",
)
async def apply_episode_breakdown(
    episode_id: uuid.UUID,
    payload: ScriptParseRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScriptService, Depends(get_script_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> Sequence[SceneRead]:
    """
    Take full screenplay text, extract scenes and dialogue, and save into the database.
    """
    scenes = await service.apply_breakdown_to_episode(episode_id, payload.script_text)
    await session.commit()
    return scenes


@router.get(
    "/episodes/{episode_id}/scenes",
    response_model=list[SceneRead],
    summary="Get scenes for an episode",
)
async def list_episode_scenes(
    episode_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScriptService, Depends(get_script_service)],
) -> Sequence[SceneRead]:
    """List all structured scenes for the episode."""
    return await service.list_scenes(episode_id)


@router.patch(
    "/scenes/{scene_id}",
    response_model=SceneRead,
    summary="Update scene details and instructions",
)
async def update_scene(
    scene_id: uuid.UUID,
    payload: SceneUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScriptService, Depends(get_script_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SceneRead:
    """Update camera, lighting, audio, or action details for a scene."""
    scene = await service.update_scene(scene_id, payload)
    await session.commit()
    return scene


@router.delete(
    "/scenes/{scene_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a scene",
)
async def delete_scene(
    scene_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[ScriptService, Depends(get_script_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Delete a scene and its associated dialogue lines."""
    await service.delete_scene(scene_id)
    await session.commit()
