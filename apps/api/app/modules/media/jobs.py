from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.db.session import async_session_factory
from app.models.character import Character, CharacterReference
from app.models.enums import GenerationStatus, GenerationType, MediaSourceType, MediaType
from app.models.environment import Environment, EnvironmentReference
from app.models.generation import AIProvider, GenerationJob
from app.models.media import MediaAsset
from app.models.production import ProductionCharacter
from app.models.script import Scene
from app.modules.media.storage import resolve_public_or_data_uri, save_local_file
from app.modules.media.video_providers import get_video_provider_adapter


class GenerationJobRead(BaseModel):
    """Serialized status payload for an asynchronous media generation job."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    generation_type: GenerationType
    status: GenerationStatus
    production_id: uuid.UUID | None = None
    episode_id: uuid.UUID | None = None
    scene_id: uuid.UUID | None = None
    external_job_id: str | None = None
    error_message: str | None = None
    usage_metadata: dict = {}
    output_url: str | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    created_at: datetime


class EpisodeCompileResponse(BaseModel):
    """Response returned when assembling an entire episode MP4."""

    episode_id: uuid.UUID
    rendered_video_url: str
    scene_count: int


def serialize_generation_job(job: GenerationJob) -> GenerationJobRead:
    """Convert a GenerationJob ORM model into GenerationJobRead with output_url."""
    output_url = None
    if isinstance(job.usage_metadata, dict):
        output_url = job.usage_metadata.get("output_url")
    return GenerationJobRead(
        id=job.id,
        generation_type=job.generation_type,
        status=job.status,
        production_id=job.production_id,
        episode_id=job.episode_id,
        scene_id=job.scene_id,
        external_job_id=job.external_job_id,
        error_message=job.error_message,
        usage_metadata=job.usage_metadata or {},
        output_url=output_url,
        started_at=job.started_at,
        completed_at=job.completed_at,
        created_at=job.created_at,
    )


async def ensure_ai_provider(
    session: AsyncSession,
    slug: str,
    name: str | None = None,
) -> AIProvider:
    """Fetch an AIProvider by slug, creating it on first use."""
    existing = (
        await session.execute(select(AIProvider).where(AIProvider.slug == slug))
    ).scalar_one_or_none()
    if existing:
        return existing

    provider = AIProvider(
        slug=slug,
        name=name or slug.replace("_", " ").title(),
        is_enabled=True,
        capabilities={"video": True},
    )
    session.add(provider)
    await session.flush()
    return provider


async def enforce_daily_render_quota(session: AsyncSession, user_id: uuid.UUID) -> None:
    """Prevent runaway or duplicate paid render costs by capping daily jobs per user."""
    settings = get_settings()
    limit = max(1, settings.MAX_DAILY_RENDERS_PER_USER)
    cutoff = datetime.now(UTC) - timedelta(hours=24)
    stmt = select(func.count(GenerationJob.id)).where(
        GenerationJob.requested_by_id == user_id,
        GenerationJob.created_at >= cutoff,
    )
    count = (await session.execute(stmt)).scalar_one() or 0
    if count >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Daily render quota reached ({limit} jobs / 24h).",
        )


async def find_active_scene_job(
    session: AsyncSession,
    scene_id: uuid.UUID,
) -> GenerationJob | None:
    """Return an existing PENDING or PROCESSING video job for idempotency."""
    stmt = (
        select(GenerationJob)
        .where(
            GenerationJob.scene_id == scene_id,
            GenerationJob.generation_type == GenerationType.VIDEO,
            GenerationJob.status.in_([GenerationStatus.PENDING, GenerationStatus.PROCESSING]),
        )
        .order_by(GenerationJob.created_at.desc())
        .limit(1)
    )
    return (await session.execute(stmt)).scalar_one_or_none()


async def collect_scene_reference_uris(
    session: AsyncSession,
    scene: Scene,
) -> list[str]:
    """
    Resolve reference image URIs for:
    1. Explicitly cast Digital Actors in the scene (SceneCharacter)
    2. Digital Actors cast into speaking roles in the production (ProductionCharacter)
    3. Fallback Character.name matches for speaking lines
    4. Linked Environment reference images (EnvironmentReference)
    """
    char_ids: list[uuid.UUID] = [link.character_id for link in scene.character_links]
    speaker_names = list(
        {
            d.speaker_label.strip().lower()
            for d in scene.dialogue_entries
            if d.speaker_label and d.speaker_label.strip()
        }
    )

    if speaker_names:
        if scene.episode:
            prod_stmt = select(ProductionCharacter.character_id).where(
                ProductionCharacter.production_id == scene.episode.production_id,
                func.lower(ProductionCharacter.role_in_production).in_(speaker_names),
            )
            char_ids.extend((await session.execute(prod_stmt)).scalars().all())

        name_stmt = select(Character.id).where(func.lower(Character.name).in_(speaker_names))
        char_ids.extend((await session.execute(name_stmt)).scalars().all())

    unique_char_ids = list(dict.fromkeys(char_ids))
    uris: list[str] = []

    if unique_char_ids:
        stmt = (
            select(Character)
            .options(selectinload(Character.references).selectinload(CharacterReference.media_asset))
            .where(Character.id.in_(unique_char_ids))
        )
        chars = (await session.execute(stmt)).scalars().all()
        for ch in chars:
            for ref in sorted(ch.references, key=lambda r: (not r.is_primary, r.sort_order)):
                if ref.media_asset:
                    uri = resolve_public_or_data_uri(
                        ref.media_asset.storage_key,
                        ref.media_asset.mime_type or "image/jpeg",
                    )
                    if uri:
                        uris.append(uri)
                        break

    if scene.environment and scene.environment.references:
        env_refs = sorted(
            scene.environment.references,
            key=lambda r: (not r.is_primary, r.sort_order),
        )
        for ref in env_refs:
            if ref.media_asset:
                uri = resolve_public_or_data_uri(
                    ref.media_asset.storage_key,
                    ref.media_asset.mime_type or "image/jpeg",
                )
                if uri:
                    uris.append(uri)
                    break

    return uris


async def run_scene_video_job_background(
    job_id: uuid.UUID,
    base_url: str,
    user_id: uuid.UUID,
    provider_slug: str | None = None,
) -> None:
    """Execute a queued scene video job in the background and update DB state."""
    async with async_session_factory() as session:
        job = (
            await session.execute(select(GenerationJob).where(GenerationJob.id == job_id))
        ).scalar_one_or_none()
        if not job or not job.scene_id:
            return

        job.status = GenerationStatus.PROCESSING
        job.started_at = datetime.now(UTC)
        await session.commit()

        try:
            scene_stmt = (
                select(Scene)
                .options(
                    selectinload(Scene.shots),
                    selectinload(Scene.dialogue_entries),
                    selectinload(Scene.character_links),
                    selectinload(Scene.episode),
                    selectinload(Scene.environment)
                    .selectinload(Environment.references)
                    .selectinload(EnvironmentReference.media_asset),
                )
                .where(Scene.id == job.scene_id)
            )
            scene = (await session.execute(scene_stmt)).scalar_one_or_none()
            if not scene:
                raise RuntimeError("Target scene no longer exists.")

            ref_uris = await collect_scene_reference_uris(session, scene)
            adapter = get_video_provider_adapter(provider_slug)
            result = await adapter.render_scene(scene, reference_image_uris=ref_uris)

            storage_key = f"renders/scenes/{scene.id}.mp4"
            _, size_bytes = save_local_file(storage_key, result.video_bytes)

            asset = MediaAsset(
                name=f"Scene {scene.scene_number} Video ({result.provider_slug})",
                media_type=MediaType.VIDEO,
                source_type=MediaSourceType.AI_GENERATED,
                storage_bucket=get_settings().STORAGE_BACKEND,
                storage_key=f"{storage_key}?v={uuid.uuid4().hex[:8]}",
                mime_type=result.mime_type,
                file_size_bytes=size_bytes,
                width=1280,
                height=720,
                scene_id=scene.id,
                generation_job_id=job.id,
                uploaded_by_id=user_id,
                extra_metadata={
                    "provider": result.provider_slug,
                    "scene_id": str(scene.id),
                    "reference_count": len(ref_uris),
                },
            )
            session.add(asset)
            await session.flush()

            output_url = f"{base_url.rstrip('/')}/api/v1/media/files/{storage_key}?t={uuid.uuid4().hex[:6]}"
            scene.rendered_video_url = output_url
            job.status = GenerationStatus.COMPLETED
            job.external_job_id = result.external_job_id
            job.completed_at = datetime.now(UTC)
            job.usage_metadata = {
                **(job.usage_metadata or {}),
                "provider": result.provider_slug,
                "file_size_bytes": size_bytes,
                "output_url": output_url,
                "reference_count": len(ref_uris),
            }
            await session.commit()
        except Exception as exc:
            job.status = GenerationStatus.FAILED
            job.error_message = str(exc)[:1000]
            job.completed_at = datetime.now(UTC)
            await session.commit()
