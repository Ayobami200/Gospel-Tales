from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, Uuid, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import expression

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import EnvironmentReferenceType, str_enum

if TYPE_CHECKING:
    from app.models.media import MediaAsset
    from app.models.production import ProductionEnvironment
    from app.models.script import Scene
    from app.models.user import User


class Environment(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Reusable location, setting, or backdrop across scenes and productions."""

    __tablename__ = "environments"

    name: Mapped[str] = mapped_column(String(150), index=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    visual_characteristics: Mapped[str | None] = mapped_column(Text, nullable=True)
    lighting_info: Mapped[str | None] = mapped_column(Text, nullable=True)
    time_period: Mapped[str | None] = mapped_column(String(120), nullable=True)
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
    references: Mapped[list[EnvironmentReference]] = relationship(
        back_populates="environment",
        cascade="all, delete-orphan",
    )
    production_links: Mapped[list[ProductionEnvironment]] = relationship(
        back_populates="environment",
        cascade="all, delete-orphan",
    )
    scenes: Mapped[list[Scene]] = relationship(back_populates="environment")


class EnvironmentReference(UUIDPrimaryKeyMixin, Base):
    """Visual reference asset linked to an environment."""

    __tablename__ = "environment_references"
    __table_args__ = (
        UniqueConstraint(
            "environment_id",
            "media_asset_id",
            name="uq_environment_references_environment_media",
        ),
    )

    environment_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("environments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    media_asset_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_assets.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    reference_type: Mapped[EnvironmentReferenceType] = mapped_column(
        str_enum(EnvironmentReferenceType),
        default=EnvironmentReferenceType.ESTABLISHING,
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

    environment: Mapped[Environment] = relationship(back_populates="references")
    media_asset: Mapped[MediaAsset] = relationship()
