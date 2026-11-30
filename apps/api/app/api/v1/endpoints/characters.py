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
from app.models.character import Character, CharacterReference
from app.models.enums import CharacterReferenceType, MediaSourceType, MediaType
from app.models.media import MediaAsset
from app.models.user import User
from app.modules.characters.repository import CharacterRepository
from app.modules.characters.schemas import (
    BatchCharacterCreate,
    CharacterCreate,
    CharacterRead,
    CharacterReferenceRead,
    CharacterUpdate,
    VoiceProfileCreate,
    VoiceProfileRead,
)
from app.modules.characters.service import CharacterService
from app.modules.media.storage import save_local_file

router = APIRouter()


def get_character_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> CharacterService:
    return CharacterService(CharacterRepository(session))


def _serialize_character(char: Character, base_url: str) -> CharacterRead:
    """Attach resolved image_url to each CharacterReferenceRead."""
    data = CharacterRead.model_validate(char)
    refs_out: list[CharacterReferenceRead] = []
    for ref in char.references:
        ref_read = CharacterReferenceRead.model_validate(ref)
        if ref.media_asset:
            clean_key = ref.media_asset.storage_key.split("?")[0]
            ref_read.image_url = f"{base_url}/api/v1/media/files/{clean_key}"
        refs_out.append(ref_read)
    data.references = refs_out
    return data


# --- Characters ---
@router.get(
    "",
    response_model=list[CharacterRead],
    summary="List characters in Character Bible",
)
async def list_characters(
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    include_archived: bool = Query(False),
) -> list[CharacterRead]:
    """List studio character profiles."""
    chars = await service.list_characters(
        skip=skip, limit=limit, include_archived=include_archived
    )
    base_url = str(request.base_url).rstrip("/")
    return [_serialize_character(c, base_url) for c in chars]


@router.post(
    "",
    response_model=CharacterRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new character",
)
async def create_character(
    payload: CharacterCreate,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> CharacterRead:
    """Create a new character profile in the bible."""
    char = await service.create_character(payload, creator_id=current_user.id)
    await session.commit()
    return _serialize_character(char, str(request.base_url).rstrip("/"))


@router.post(
    "/batch",
    response_model=list[CharacterRead],
    status_code=status.HTTP_201_CREATED,
    summary="Batch import characters from script or cast list",
)
async def batch_create_characters(
    payload: BatchCharacterCreate,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> list[CharacterRead]:
    """Auto-create characters from screenplay character cues and link to production."""
    chars = await service.batch_create_or_link(payload, creator_id=current_user.id)
    await session.commit()
    base_url = str(request.base_url).rstrip("/")
    return [_serialize_character(c, base_url) for c in chars]


@router.get(
    "/production/{production_id}",
    response_model=list[CharacterRead],
    summary="Get characters linked to a production",
)
async def list_production_characters(
    production_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
) -> list[CharacterRead]:
    """List cast members linked to a specific production."""
    chars = await service.list_characters_for_production(production_id)
    base_url = str(request.base_url).rstrip("/")
    return [_serialize_character(c, base_url) for c in chars]


@router.get(
    "/{character_id}",
    response_model=CharacterRead,
    summary="Get character details",
)
async def get_character(
    character_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
) -> CharacterRead:
    """Retrieve full character profile."""
    char = await service.get_character(character_id)
    return _serialize_character(char, str(request.base_url).rstrip("/"))


@router.patch(
    "/{character_id}",
    response_model=CharacterRead,
    summary="Update character details",
)
async def update_character(
    character_id: uuid.UUID,
    payload: CharacterUpdate,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> CharacterRead:
    """Update appearance, personality, or voice profile for a character."""
    char = await service.update_character(character_id, payload)
    await session.commit()
    return _serialize_character(char, str(request.base_url).rstrip("/"))


@router.delete(
    "/{character_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a character",
)
async def delete_character(
    character_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Remove a character from the studio bible."""
    await service.delete_character(character_id)
    await session.commit()


# --- Character Reference Images ---
@router.post(
    "/{character_id}/references",
    response_model=CharacterRead,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a visual reference image for character consistency",
)
async def upload_character_reference(
    character_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    file: UploadFile = File(...),
    reference_type: CharacterReferenceType = Form(CharacterReferenceType.FACE),
    notes: str | None = Form(None),
) -> CharacterRead:
    """Upload a face, full-body, or turnaround reference image for a character."""
    char = await service.get_character(character_id)

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only image files (PNG, JPG, WebP) are supported",
        )

    raw_bytes = await file.read()
    ext = "png" if "png" in file.content_type else "webp" if "webp" in file.content_type else "jpg"
    storage_key = f"references/characters/{character_id}/{uuid.uuid4().hex}.{ext}"
    _, size_bytes = save_local_file(storage_key, raw_bytes)

    asset = MediaAsset(
        name=f"{char.name} - {reference_type.value} reference",
        media_type=MediaType.IMAGE,
        source_type=MediaSourceType.UPLOADED,
        storage_bucket="local",
        storage_key=storage_key,
        mime_type=file.content_type,
        file_size_bytes=size_bytes,
        character_id=character_id,
        uploaded_by_id=current_user.id,
        extra_metadata={"reference_type": reference_type.value},
    )
    session.add(asset)
    await session.flush()

    is_first = len(char.references) == 0
    ref = CharacterReference(
        character_id=character_id,
        media_asset_id=asset.id,
        reference_type=reference_type,
        is_primary=is_first,
        is_approved=True,
        notes=notes,
        sort_order=len(char.references),
    )
    session.add(ref)
    await session.commit()

    refreshed = await service.get_character(character_id)
    return _serialize_character(refreshed, str(request.base_url).rstrip("/"))


@router.delete(
    "/references/{reference_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a character reference image",
)
async def delete_character_reference(
    reference_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Remove a reference image from a character."""
    ref = (
        await session.execute(
            select(CharacterReference).where(CharacterReference.id == reference_id)
        )
    ).scalar_one_or_none()
    if not ref:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Reference not found"
        )
    await session.execute(
        delete(CharacterReference).where(CharacterReference.id == reference_id)
    )
    await session.commit()


# --- Voice Profiles ---
@router.get(
    "/voices/all",
    response_model=list[VoiceProfileRead],
    summary="List voice profiles",
)
async def list_voice_profiles(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
) -> Sequence[VoiceProfileRead]:
    """List all configured TTS voice models."""
    return await service.list_voice_profiles()


@router.post(
    "/voices",
    response_model=VoiceProfileRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a voice profile",
)
async def create_voice_profile(
    payload: VoiceProfileCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CharacterService, Depends(get_character_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> VoiceProfileRead:
    """Register a new voice profile for character speech."""
    vp = await service.create_voice_profile(payload, creator_id=current_user.id)
    await session.commit()
    return vp
