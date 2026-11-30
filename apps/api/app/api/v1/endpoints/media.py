import asyncio
import mimetypes
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.enums import MediaSourceType, MediaType
from app.models.media import MediaAsset
from app.models.script import DialogueEntry, Scene, Shot
from app.models.user import User
from app.modules.media.renderers import (
    render_storyboard_image,
    synthesize_dialogue_audio,
)
from app.modules.media.storage import STORAGE_ROOT, get_local_file_path, save_local_file
from app.modules.media.video_compiler import compile_scene_to_mp4
from app.modules.scripts.schemas import DialogueEntryRead, SceneRead
from app.modules.storyboards.schemas import ShotRead

router = APIRouter()


@router.get(
    "/files/{file_path:path}",
    summary="Serve a stored local studio media file",
)
async def serve_media_file(file_path: str) -> FileResponse:
    """Serve rendered images and audio files from local studio storage."""
    resolved = get_local_file_path(file_path)
    if not str(resolved).startswith(str(STORAGE_ROOT.resolve())) or not resolved.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Media file not found",
        )
    media_type, _ = mimetypes.guess_type(str(resolved))
    return FileResponse(resolved, media_type=media_type or "application/octet-stream")


@router.post(
    "/shots/{shot_id}/render",
    response_model=ShotRead,
    summary="Render a storyboard frame for a shot (Pollinations AI + local fallback)",
)
async def render_shot_frame(
    shot_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ShotRead:
    """Render an AI storyboard frame from the shot's compiled prompt and save locally."""
    shot = (await session.execute(select(Shot).where(Shot.id == shot_id))).scalar_one_or_none()
    if not shot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shot not found")

    scene = (
        await session.execute(select(Scene).where(Scene.id == shot.scene_id))
    ).scalar_one_or_none()

    prompt = shot.compiled_prompt or shot.visual_description or (scene.title if scene else "Cinematic storyboard frame")
    img_bytes, mime_type, ext, provider = await render_storyboard_image(prompt)

    storage_key = f"renders/shots/{shot.id}.{ext}"
    _, size_bytes = save_local_file(storage_key, img_bytes)

    asset = MediaAsset(
        name=f"Shot {shot.shot_number} Render ({provider})",
        media_type=MediaType.IMAGE,
        source_type=MediaSourceType.AI_GENERATED,
        storage_bucket="local",
        storage_key=f"{storage_key}?v={uuid.uuid4().hex[:8]}",
        mime_type=mime_type,
        file_size_bytes=size_bytes,
        width=1024,
        height=576,
        scene_id=shot.scene_id,
        uploaded_by_id=current_user.id,
        extra_metadata={"provider": provider, "shot_id": str(shot.id)},
    )
    session.add(asset)
    await session.flush()

    base_url = str(request.base_url).rstrip("/")
    shot.media_asset_id = asset.id
    shot.rendered_image_url = f"{base_url}/api/v1/media/files/{storage_key}?t={uuid.uuid4().hex[:6]}"
    await session.commit()
    await session.refresh(shot)
    return shot


@router.post(
    "/dialogue/{dialogue_id}/voiceover",
    response_model=DialogueEntryRead,
    summary="Generate neural TTS voiceover for a dialogue line (edge-tts)",
)
async def generate_dialogue_voiceover(
    dialogue_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> DialogueEntryRead:
    """Synthesize spoken MP3 audio for a dialogue line and store locally."""
    entry = (
        await session.execute(
            select(DialogueEntry).where(DialogueEntry.id == dialogue_id)
        )
    ).scalar_one_or_none()
    if not entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Dialogue entry not found"
        )

    audio_bytes, mime_type, provider = await synthesize_dialogue_audio(
        entry.text, entry.speaker_label
    )
    storage_key = f"audio/dialogue/{entry.id}.mp3"
    _, size_bytes = save_local_file(storage_key, audio_bytes)

    asset = MediaAsset(
        name=f"{entry.speaker_label or 'Voice'} Line {entry.line_order}",
        media_type=MediaType.AUDIO,
        source_type=MediaSourceType.AI_GENERATED,
        storage_bucket="local",
        storage_key=f"{storage_key}?v={uuid.uuid4().hex[:8]}",
        mime_type=mime_type,
        file_size_bytes=size_bytes,
        scene_id=entry.scene_id,
        uploaded_by_id=current_user.id,
        extra_metadata={"provider": provider, "dialogue_id": str(entry.id)},
    )
    session.add(asset)
    await session.flush()

    base_url = str(request.base_url).rstrip("/")
    entry.audio_media_asset_id = asset.id
    entry.audio_url = f"{base_url}/api/v1/media/files/{storage_key}?t={uuid.uuid4().hex[:6]}"
    await session.commit()
    await session.refresh(entry)
    return entry


@router.post(
    "/scenes/{scene_id}/compile-video",
    response_model=SceneRead,
    summary="Compile scene storyboard shots and dialogue audio into an MP4 video",
)
async def compile_scene_video(
    scene_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SceneRead:
    """Compile rendered shots (with Ken Burns motion) + dialogue MP3s into an MP4."""
    stmt = (
        select(Scene)
        .options(
            selectinload(Scene.shots),
            selectinload(Scene.dialogue_entries),
        )
        .where(Scene.id == scene_id)
    )
    scene = (await session.execute(stmt)).scalar_one_or_none()
    if not scene:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Scene not found"
        )

    mp4_bytes = await asyncio.to_thread(compile_scene_to_mp4, scene)
    storage_key = f"renders/scenes/{scene.id}.mp4"
    _, size_bytes = save_local_file(storage_key, mp4_bytes)

    asset = MediaAsset(
        name=f"Scene {scene.scene_number} Animatic Video",
        media_type=MediaType.VIDEO,
        source_type=MediaSourceType.AI_GENERATED,
        storage_bucket="local",
        storage_key=f"{storage_key}?v={uuid.uuid4().hex[:8]}",
        mime_type="video/mp4",
        file_size_bytes=size_bytes,
        width=1280,
        height=720,
        scene_id=scene.id,
        uploaded_by_id=current_user.id,
        extra_metadata={"compiler": "ffmpeg-ken-burns", "scene_id": str(scene.id)},
    )
    session.add(asset)
    await session.flush()

    base_url = str(request.base_url).rstrip("/")
    scene.rendered_video_url = (
        f"{base_url}/api/v1/media/files/{storage_key}?t={uuid.uuid4().hex[:6]}"
    )
    await session.commit()

    refreshed = (await session.execute(stmt)).scalar_one()
    return SceneRead.model_validate(refreshed)
