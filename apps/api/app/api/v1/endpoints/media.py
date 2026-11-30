import asyncio
import mimetypes
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.auth import get_current_user
from app.core.config import get_settings
from app.db.session import get_db
from app.models.character import Character
from app.models.enums import GenerationStatus, GenerationType, MediaSourceType, MediaType
from app.models.generation import GenerationJob
from app.models.media import MediaAsset
from app.models.production import ProductionCharacter
from app.models.script import DialogueEntry, Episode, Scene, Shot
from app.models.user import User
from app.modules.media.jobs import (
    EpisodeCompileResponse,
    GenerationJobRead,
    enforce_daily_render_quota,
    ensure_ai_provider,
    find_active_scene_job,
    run_scene_video_job_background,
    serialize_generation_job,
)
from app.modules.media.renderers import (
    render_storyboard_image,
    synthesize_dialogue_audio,
)
from app.modules.media.storage import (
    STORAGE_ROOT,
    get_local_file_path,
    get_storage_stats,
    save_local_file,
)
from app.modules.media.video_compiler import compile_episode_to_mp4, compile_scene_to_mp4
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

    voice_override: str | None = None
    if entry.character_id:
        ch = (
            await session.execute(
                select(Character)
                .options(selectinload(Character.default_voice_profile))
                .where(Character.id == entry.character_id)
            )
        ).scalar_one_or_none()
        if ch and ch.default_voice_profile:
            voice_override = ch.default_voice_profile.provider_voice_id
    elif entry.speaker_label:
        scene = (
            await session.execute(
                select(Scene).options(selectinload(Scene.episode)).where(Scene.id == entry.scene_id)
            )
        ).scalar_one_or_none()
        speaker_lower = entry.speaker_label.strip().lower()
        if scene and scene.episode:
            plink = (
                await session.execute(
                    select(ProductionCharacter)
                    .options(
                        selectinload(ProductionCharacter.voice_profile_override),
                        selectinload(ProductionCharacter.character).selectinload(
                            Character.default_voice_profile
                        ),
                    )
                    .where(
                        ProductionCharacter.production_id == scene.episode.production_id,
                        func.lower(ProductionCharacter.role_in_production) == speaker_lower,
                    )
                )
            ).scalar_one_or_none()
            if plink:
                if plink.voice_profile_override:
                    voice_override = plink.voice_profile_override.provider_voice_id
                elif plink.character and plink.character.default_voice_profile:
                    voice_override = plink.character.default_voice_profile.provider_voice_id

        if not voice_override:
            ch_by_name = (
                await session.execute(
                    select(Character)
                    .options(selectinload(Character.default_voice_profile))
                    .where(func.lower(Character.name) == speaker_lower)
                )
            ).scalar_one_or_none()
            if ch_by_name and ch_by_name.default_voice_profile:
                voice_override = ch_by_name.default_voice_profile.provider_voice_id

    audio_bytes, mime_type, provider = await synthesize_dialogue_audio(
        entry.text,
        entry.speaker_label,
        voice_override=voice_override,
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


@router.post(
    "/scenes/{scene_id}/compile-video-async",
    response_model=GenerationJobRead,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Queue an asynchronous scene video render job with quota and deduplication",
)
async def compile_scene_video_async(
    scene_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
    provider: str | None = None,
) -> GenerationJobRead:
    """Queue a background scene video render job (idempotent while job is active)."""
    scene = (await session.execute(select(Scene).where(Scene.id == scene_id))).scalar_one_or_none()
    if not scene:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scene not found")

    active_job = await find_active_scene_job(session, scene_id)
    if active_job:
        return serialize_generation_job(active_job)

    await enforce_daily_render_quota(session, current_user.id)

    settings = get_settings()
    provider_slug = (provider or settings.VIDEO_PROVIDER or "local_ffmpeg").strip().lower()
    ai_provider = await ensure_ai_provider(session, provider_slug)

    job = GenerationJob(
        generation_type=GenerationType.VIDEO,
        provider_id=ai_provider.id,
        episode_id=scene.episode_id,
        scene_id=scene.id,
        requested_by_id=current_user.id,
        prompt=scene.action or scene.title,
        status=GenerationStatus.PENDING,
        usage_metadata={"provider": provider_slug},
    )
    session.add(job)
    await session.commit()
    await session.refresh(job)

    base_url = str(request.base_url).rstrip("/")
    asyncio.create_task(
        run_scene_video_job_background(
            job.id,
            base_url=base_url,
            user_id=current_user.id,
            provider_slug=provider_slug,
        )
    )
    return serialize_generation_job(job)


@router.post(
    "/episodes/{episode_id}/compile-video",
    response_model=EpisodeCompileResponse,
    summary="Assemble all scenes in an episode into a single MP4 video",
)
async def compile_episode_video(
    episode_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> EpisodeCompileResponse:
    """Concatenate all scenes in an episode into one downloadable MP4."""
    episode = (
        await session.execute(select(Episode).where(Episode.id == episode_id))
    ).scalar_one_or_none()
    if not episode:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Episode not found")

    scenes_stmt = (
        select(Scene)
        .options(
            selectinload(Scene.shots),
            selectinload(Scene.dialogue_entries),
        )
        .where(Scene.episode_id == episode_id)
        .order_by(Scene.scene_number)
    )
    scenes = list((await session.execute(scenes_stmt)).scalars().all())
    if not scenes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Episode has no scenes to compile.",
        )

    mp4_bytes = await asyncio.to_thread(compile_episode_to_mp4, scenes)
    storage_key = f"renders/episodes/{episode.id}.mp4"
    _, size_bytes = save_local_file(storage_key, mp4_bytes)

    asset = MediaAsset(
        name=f"Episode {episode.episode_number} Full Cut",
        media_type=MediaType.VIDEO,
        source_type=MediaSourceType.AI_GENERATED,
        storage_bucket=get_settings().STORAGE_BACKEND,
        storage_key=f"{storage_key}?v={uuid.uuid4().hex[:8]}",
        mime_type="video/mp4",
        file_size_bytes=size_bytes,
        width=1280,
        height=720,
        uploaded_by_id=current_user.id,
        extra_metadata={"compiler": "ffmpeg-episode-concat", "episode_id": str(episode.id)},
    )
    session.add(asset)
    await session.commit()

    base_url = str(request.base_url).rstrip("/")
    rendered_video_url = f"{base_url}/api/v1/media/files/{storage_key}?t={uuid.uuid4().hex[:6]}"
    return EpisodeCompileResponse(
        episode_id=episode.id,
        rendered_video_url=rendered_video_url,
        scene_count=len(scenes),
    )


@router.get(
    "/jobs/{job_id}",
    response_model=GenerationJobRead,
    summary="Get status of a media generation job",
)
async def get_generation_job(
    job_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> GenerationJobRead:
    """Return live status and output URL for a GenerationJob."""
    job = (
        await session.execute(select(GenerationJob).where(GenerationJob.id == job_id))
    ).scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    return serialize_generation_job(job)


@router.get(
    "/jobs",
    response_model=list[GenerationJobRead],
    summary="List recent media generation jobs",
)
async def list_generation_jobs(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
    scene_id: uuid.UUID | None = None,
    episode_id: uuid.UUID | None = None,
) -> list[GenerationJobRead]:
    """List recent GenerationJobs for the current user or target scene/episode."""
    stmt = select(GenerationJob).where(GenerationJob.requested_by_id == current_user.id)
    if scene_id:
        stmt = stmt.where(GenerationJob.scene_id == scene_id)
    if episode_id:
        stmt = stmt.where(GenerationJob.episode_id == episode_id)
    stmt = stmt.order_by(GenerationJob.created_at.desc()).limit(20)
    jobs = (await session.execute(stmt)).scalars().all()
    return [serialize_generation_job(j) for j in jobs]


class StorageConfigUpdate(BaseModel):
    """Update runtime media storage and video provider options."""

    storage_backend: str | None = None
    public_media_base_url: str | None = None
    s3_endpoint_url: str | None = None
    s3_bucket_name: str | None = None
    s3_region: str | None = None
    video_provider: str | None = None


@router.get(
    "/storage/status",
    summary="Inspect active media storage backend, disk usage, and video provider settings",
)
async def read_storage_status(
    current_user: Annotated[User, Depends(get_current_user)],
) -> dict:
    """Return studio storage options, disk usage, and active video provider."""
    return get_storage_stats()


@router.patch(
    "/storage/config",
    summary="Update runtime studio storage and provider options",
)
async def update_storage_config(
    payload: StorageConfigUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
) -> dict:
    """Update runtime storage backend and public media URL settings."""
    settings = get_settings()
    if payload.storage_backend is not None:
        backend = payload.storage_backend.strip().lower()
        if backend not in {"local", "s3", "supabase"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="storage_backend must be 'local', 's3', or 'supabase'.",
            )
        settings.STORAGE_BACKEND = backend
    if payload.public_media_base_url is not None:
        settings.PUBLIC_MEDIA_BASE_URL = payload.public_media_base_url.strip()
    if payload.s3_endpoint_url is not None:
        settings.S3_ENDPOINT_URL = payload.s3_endpoint_url.strip()
    if payload.s3_bucket_name is not None:
        settings.S3_BUCKET_NAME = payload.s3_bucket_name.strip()
    if payload.s3_region is not None:
        settings.S3_REGION = payload.s3_region.strip()
    if payload.video_provider is not None:
        settings.VIDEO_PROVIDER = payload.video_provider.strip().lower()
    return get_storage_stats()
