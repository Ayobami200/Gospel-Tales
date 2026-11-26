from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, String, Text, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import ProductionStatus, ProductionType, str_enum

if TYPE_CHECKING:
    from app.models.character import Character, VoiceProfile
    from app.models.environment import Environment
    from app.models.media import MediaAsset
    from app.models.script import Episode, Season
    from app.models.user import Role, User


class Production(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Creative film, series, or video production project."""

    __tablename__ = "productions"

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    production_type: Mapped[ProductionType] = mapped_column(
        str_enum(ProductionType),
        default=ProductionType.FILM,
        nullable=False,
    )
    status: Mapped[ProductionStatus] = mapped_column(
        str_enum(ProductionStatus),
        default=ProductionStatus.PLANNING,
        index=True,
        nullable=False,
    )
    cover_media_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(
            "media_assets.id",
            ondelete="SET NULL",
            use_alter=True,
            name="fk_productions_cover_media_id_media_assets",
        ),
        index=True,
        nullable=True,
    )
    created_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )

    created_by: Mapped[User] = relationship(
        back_populates="created_productions",
        foreign_keys=[created_by_id],
    )
    cover_media: Mapped[MediaAsset | None] = relationship(
        foreign_keys=[cover_media_id],
        post_update=True,
    )
    members: Mapped[list[ProductionMember]] = relationship(
        back_populates="production",
        cascade="all, delete-orphan",
    )
    seasons: Mapped[list[Season]] = relationship(
        back_populates="production",
        cascade="all, delete-orphan",
    )
    episodes: Mapped[list[Episode]] = relationship(
        back_populates="production",
        cascade="all, delete-orphan",
    )
    character_links: Mapped[list[ProductionCharacter]] = relationship(
        back_populates="production",
        cascade="all, delete-orphan",
    )
    environment_links: Mapped[list[ProductionEnvironment]] = relationship(
        back_populates="production",
        cascade="all, delete-orphan",
    )


class ProductionMember(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Explicit team membership and role assignment within a production."""

    __tablename__ = "production_members"
    __table_args__ = (
        UniqueConstraint("production_id", "user_id", name="uq_production_members_production_user"),
    )

    production_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("productions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    role_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("roles.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )

    production: Mapped[Production] = relationship(back_populates="members")
    user: Mapped[User] = relationship(back_populates="production_memberships")
    role: Mapped[Role] = relationship(back_populates="production_memberships")


class ProductionCharacter(UUIDPrimaryKeyMixin, Base):
    """Links a reusable character to a production with optional overrides."""

    __tablename__ = "production_characters"
    __table_args__ = (
        UniqueConstraint(
            "production_id",
            "character_id",
            name="uq_production_characters_production_character",
        ),
    )

    production_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("productions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    character_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("characters.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    role_in_production: Mapped[str | None] = mapped_column(String(100), nullable=True)
    voice_profile_override_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("voice_profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    production: Mapped[Production] = relationship(back_populates="character_links")
    character: Mapped[Character] = relationship(back_populates="production_links")
    voice_profile_override: Mapped[VoiceProfile | None] = relationship()


class ProductionEnvironment(UUIDPrimaryKeyMixin, Base):
    """Links a reusable environment to a production."""

    __tablename__ = "production_environments"
    __table_args__ = (
        UniqueConstraint(
            "production_id",
            "environment_id",
            name="uq_production_environments_production_environment",
        ),
    )

    production_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("productions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    environment_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("environments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    production: Mapped[Production] = relationship(back_populates="environment_links")
    environment: Mapped[Environment] = relationship(back_populates="production_links")
