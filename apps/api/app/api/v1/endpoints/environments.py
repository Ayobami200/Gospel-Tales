import uuid
from collections.abc import Sequence
from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Request,
    UploadFile,
    status,
)
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.enums import EnvironmentReferenceType, MediaSourceType, MediaType
from app.models.environment import Environment, EnvironmentReference
from app.models.media import MediaAsset
from app.models.user import User
from app.modules.environments.repository import EnvironmentRepository
from app.modules.environments.schemas import (
    BatchEnvironmentCreate,
    EnvironmentCreate,
    EnvironmentRead,
    EnvironmentReferenceRead,
    EnvironmentUpdate,
)
from app.modules.environments.service import EnvironmentService
from app.modules.media.storage import save_local_file

router = APIRouter()


def get_environment_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> EnvironmentService:
    return EnvironmentService(EnvironmentRepository(session))


def _serialize_environment(env: Environment, base_url: str) -> EnvironmentRead:
    """Attach resolved image_url to each EnvironmentReferenceRead."""
    data = EnvironmentRead.model_validate(env)
    refs_out: list[EnvironmentReferenceRead] = []
    for ref in env.references:
        ref_read = EnvironmentReferenceRead.model_validate(ref)
        if ref.media_asset:
            clean_key = ref.media_asset.storage_key.split("?")[0]
            ref_read.image_url = f"{base_url}/api/v1/media/files/{clean_key}"
        refs_out.append(ref_read)
    data.references = refs_out
    return data


@router.get(
    "",
    response_model=list[EnvironmentRead],
    summary="List environments in Locations Bible",
)
async def list_environments(
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    include_archived: bool = Query(False),
) -> list[EnvironmentRead]:
    """List studio locations and backdrops."""
    envs = await service.list_environments(
        skip=skip, limit=limit, include_archived=include_archived
    )
    base_url = str(request.base_url).rstrip("/")
    return [_serialize_environment(e, base_url) for e in envs]


@router.post(
    "",
    response_model=EnvironmentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new environment",
)
async def create_environment(
    payload: EnvironmentCreate,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> EnvironmentRead:
    """Create a reusable environment/location profile."""
    env = await service.create_environment(payload, creator_id=current_user.id)
    await session.commit()
    return _serialize_environment(env, str(request.base_url).rstrip("/"))


@router.post(
    "/batch",
    response_model=list[EnvironmentRead],
    status_code=status.HTTP_201_CREATED,
    summary="Batch import environments from screenplay headings",
)
async def batch_create_environments(
    payload: BatchEnvironmentCreate,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> list[EnvironmentRead]:
    """Auto-create environments from scene headings and link to production."""
    envs = await service.batch_create_or_link(payload, creator_id=current_user.id)
    await session.commit()
    base_url = str(request.base_url).rstrip("/")
    return [_serialize_environment(e, base_url) for e in envs]


@router.get(
    "/production/{production_id}",
    response_model=list[EnvironmentRead],
    summary="Get environments linked to a production",
)
async def list_production_environments(
    production_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
) -> list[EnvironmentRead]:
    """List environments linked to a specific production."""
    envs = await service.list_for_production(production_id)
    base_url = str(request.base_url).rstrip("/")
    return [_serialize_environment(e, base_url) for e in envs]


@router.get(
    "/{environment_id}",
    response_model=EnvironmentRead,
    summary="Get environment details",
)
async def get_environment(
    environment_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
) -> EnvironmentRead:
    """Retrieve full environment profile."""
    env = await service.get_environment(environment_id)
    return _serialize_environment(env, str(request.base_url).rstrip("/"))


@router.patch(
    "/{environment_id}",
    response_model=EnvironmentRead,
    summary="Update environment details",
)
async def update_environment(
    environment_id: uuid.UUID,
    payload: EnvironmentUpdate,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> EnvironmentRead:
    """Update visual characteristics, lighting, or time period."""
    env = await service.update_environment(environment_id, payload)
    await session.commit()
    return _serialize_environment(env, str(request.base_url).rstrip("/"))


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


# --- Environment Reference Images ---
@router.post(
    "/{environment_id}/references",
    response_model=EnvironmentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a visual reference image for an environment/set",
)
async def upload_environment_reference(
    environment_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EnvironmentService, Depends(get_environment_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    file: UploadFile = File(...),
    reference_type: EnvironmentReferenceType = Form(
        EnvironmentReferenceType.ESTABLISHING
    ),
    notes: str | None = Form(None),
) -> EnvironmentRead:
    """Upload an establishing, interior, or lighting reference image for a location."""
    env = await service.get_environment(environment_id)

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only image files (PNG, JPG, WebP) are supported",
        )

    raw_bytes = await file.read()
    ext = (
        "png"
        if "png" in file.content_type
        else "webp"
        if "webp" in file.content_type
        else "jpg"
    )
    storage_key = f"references/environments/{environment_id}/{uuid.uuid4().hex}.{ext}"
    _, size_bytes = save_local_file(storage_key, raw_bytes)

    asset = MediaAsset(
        name=f"{env.name} - {reference_type.value} reference",
        media_type=MediaType.IMAGE,
        source_type=MediaSourceType.UPLOADED,
        storage_bucket="local",
        storage_key=storage_key,
        mime_type=file.content_type,
        file_size_bytes=size_bytes,
        uploaded_by_id=current_user.id,
        extra_metadata={"reference_type": reference_type.value, "environment_id": str(environment_id)},
    )
    session.add(asset)
    await session.flush()

    ref = EnvironmentReference(
        environment_id=environment_id,
        media_asset_id=asset.id,
        reference_type=reference_type,
        is_primary=len(env.references) == 0,
        is_approved=True,
        notes=notes,
        sort_order=len(env.references),
    )
    session.add(ref)
    await session.commit()

    refreshed = await service.get_environment(environment_id)
    return _serialize_environment(refreshed, str(request.base_url).rstrip("/"))


@router.delete(
    "/references/{reference_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an environment reference image",
)
async def delete_environment_reference(
    reference_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Remove an environment reference image."""
    ref = (
        await session.execute(
            select(EnvironmentReference).where(EnvironmentReference.id == reference_id)
        )
    ).scalar_one_or_none()
    if not ref:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Reference not found"
        )
    await session.execute(
        delete(EnvironmentReference).where(EnvironmentReference.id == reference_id)
    )
    await session.commit()
