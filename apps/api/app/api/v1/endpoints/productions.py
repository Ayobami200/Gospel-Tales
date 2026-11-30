import uuid
from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.auth import get_current_user
from app.db.session import get_db
from app.models.character import Character, CharacterReference
from app.models.production import ProductionCharacter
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


# --- Digital Actor -> Role Casting ---
class ProductionCastUpsert(BaseModel):
    """Assign a permanent Digital Actor (Character) to a Role in this production."""

    character_id: uuid.UUID
    role_in_production: str | None = None
    voice_profile_override_id: uuid.UUID | None = None
    notes: str | None = None


class ProductionCastEntryRead(BaseModel):
    """Serialized cast assignment showing the Digital Actor and their Role."""

    id: uuid.UUID
    production_id: uuid.UUID
    character_id: uuid.UUID
    character_name: str
    physical_appearance: str | None = None
    primary_reference_url: str | None = None
    default_voice_profile_id: uuid.UUID | None = None
    role_in_production: str | None = None
    voice_profile_override_id: uuid.UUID | None = None
    notes: str | None = None


def _serialize_cast_entry(link: ProductionCharacter) -> ProductionCastEntryRead:
    ch = link.character
    primary_url = None
    if ch and ch.references:
        ordered = sorted(ch.references, key=lambda r: (not r.is_primary, r.sort_order))
        for ref in ordered:
            if ref.media_asset and ref.media_asset.storage_key:
                primary_url = f"/api/v1/media/files/{ref.media_asset.storage_key}"
                break
    return ProductionCastEntryRead(
        id=link.id,
        production_id=link.production_id,
        character_id=link.character_id,
        character_name=ch.name if ch else "Unknown Actor",
        physical_appearance=ch.physical_appearance if ch else None,
        primary_reference_url=primary_url,
        default_voice_profile_id=ch.default_voice_profile_id if ch else None,
        role_in_production=link.role_in_production,
        voice_profile_override_id=link.voice_profile_override_id,
        notes=link.notes,
    )


@router.get(
    "/{production_id}/cast",
    response_model=list[ProductionCastEntryRead],
    summary="List Digital Actors cast into roles for this production",
)
async def list_production_cast(
    production_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> list[ProductionCastEntryRead]:
    """Return all ProductionCharacter casting assignments for a production."""
    stmt = (
        select(ProductionCharacter)
        .options(
            selectinload(ProductionCharacter.character)
            .selectinload(Character.references)
            .selectinload(CharacterReference.media_asset)
        )
        .where(ProductionCharacter.production_id == production_id)
        .order_by(ProductionCharacter.created_at.asc())
    )
    links = (await session.execute(stmt)).scalars().all()
    return [_serialize_cast_entry(link) for link in links]


@router.put(
    "/{production_id}/cast",
    response_model=ProductionCastEntryRead,
    summary="Cast a Digital Actor into a role in this production",
)
async def upsert_production_cast(
    production_id: uuid.UUID,
    payload: ProductionCastUpsert,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ProductionCastEntryRead:
    """Create or update a Digital Actor -> Role casting in a production."""
    ch = (
        await session.execute(select(Character).where(Character.id == payload.character_id))
    ).scalar_one_or_none()
    if not ch:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Digital Actor (Character) not found",
        )

    stmt = select(ProductionCharacter).where(
        ProductionCharacter.production_id == production_id,
        ProductionCharacter.character_id == payload.character_id,
    )
    existing = (await session.execute(stmt)).scalar_one_or_none()
    if existing:
        existing.role_in_production = payload.role_in_production
        existing.voice_profile_override_id = payload.voice_profile_override_id
        existing.notes = payload.notes
    else:
        existing = ProductionCharacter(
            production_id=production_id,
            character_id=payload.character_id,
            role_in_production=payload.role_in_production,
            voice_profile_override_id=payload.voice_profile_override_id,
            notes=payload.notes,
        )
        session.add(existing)
    await session.commit()

    refreshed_stmt = (
        select(ProductionCharacter)
        .options(
            selectinload(ProductionCharacter.character)
            .selectinload(Character.references)
            .selectinload(CharacterReference.media_asset)
        )
        .where(ProductionCharacter.id == existing.id)
    )
    refreshed = (await session.execute(refreshed_stmt)).scalar_one()
    return _serialize_cast_entry(refreshed)


@router.delete(
    "/{production_id}/cast/{character_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a cast assignment from this production",
)
async def remove_production_cast(
    production_id: uuid.UUID,
    character_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Uncast a Digital Actor from a production."""
    await session.execute(
        delete(ProductionCharacter).where(
            ProductionCharacter.production_id == production_id,
            ProductionCharacter.character_id == character_id,
        )
    )
    await session.commit()
