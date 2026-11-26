from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, Uuid, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import expression

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import CharacterReferenceType, str_enum

if TYPE_CHECKING:
    from app.models.media import MediaAsset
    from app.models.production import ProductionCharacter
    from app.models.script import DialogueEntry, SceneCharacter
    from app.models.user import User


class VoiceProfile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Reusable AI voice profile for characters and narration."""

    __tablename__ = "voice_profiles"

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    provider: Mapped[str] = mapped_column(String(80), nullable=False)
    provider_voice_id: Mapped[str | None] = mapped_column(String(200), nullable=True)
    tone_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    language: Mapped[str] = mapped_column(String(32), default="en", server_default="en")
    sample_media_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(
            "media_assets.id",
            ondelete="SET NULL",
            use_alter=True,
            name="fk_voice_profiles_sample_media_id_media_assets",
        ),
        nullable=True,
    )
    provider_metadata: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default=expression.text("'{}'::jsonb"),
        nullable=False,
    )
    created_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )

    created_by: Mapped[User] = relationship()
    sample_media: Mapped[MediaAsset | None] = relationship(foreign_keys=[sample_media_id])
    characters: Mapped[list[Character]] = relationship(back_populates="default_voice_profile")


class Character(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Reusable AI character/actor profile across productions."""

    __tablename__ = "characters"

    name: Mapped[str] = mapped_column(String(150), index=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    biography: Mapped[str | None] = mapped_column(Text, nullable=True)
    personality: Mapped[str | None] = mapped_column(Text, nullable=True)
    age_description: Mapped[str | None] = mapped_column(String(120), nullable=True)
    physical_appearance: Mapped[str | None] = mapped_column(Text, nullable=True)
    default_voice_profile_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("voice_profiles.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    extra_metadata: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default=expression.text("'{}'::jsonb"),
        nullable=False,
    )
    is_archived: Mapped[bool] = mapped_column(default=False, server_default="false")
    created_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )

    created_by: Mapped[User] = relationship()
    default_voice_profile: Mapped[VoiceProfile | None] = relationship(back_populates="characters")
    references: Mapped[list[CharacterReference]] = relationship(
        back_populates="character",
        cascade="all, delete-orphan",
    )
    production_links: Mapped[list[ProductionCharacter]] = relationship(
        back_populates="character",
        cascade="all, delete-orphan",
    )
    scene_links: Mapped[list[SceneCharacter]] = relationship(
        back_populates="character",
        cascade="all, delete-orphan",
    )
    dialogue_entries: Mapped[list[DialogueEntry]] = relationship(back_populates="character")


class CharacterReference(UUIDPrimaryKeyMixin, Base):
    """Identity-preserving reference image linked to a character."""

    __tablename__ = "character_references"
    __table_args__ = (
        UniqueConstraint(
            "character_id",
            "media_asset_id",
            name="uq_character_references_character_media",
        ),
    )

    character_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("characters.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    media_asset_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_assets.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    reference_type: Mapped[CharacterReferenceType] = mapped_column(
        str_enum(CharacterReferenceType),
        default=CharacterReferenceType.FACE,
        nullable=False,
    )
    is_primary: Mapped[bool] = mapped_column(default=False, server_default="false")
    is_approved: Mapped[bool] = mapped_column(default=False, server_default="false")
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    character: Mapped[Character] = relationship(back_populates="references")
    media_asset: Mapped[MediaAsset] = relationship()
