from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import expression

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import ApprovalDecision, ApprovalStatus, MediaSourceType, MediaType, str_enum

if TYPE_CHECKING:
    from app.models.character import Character
    from app.models.environment import Environment
    from app.models.generation import GenerationJob
    from app.models.production import Production
    from app.models.script import Episode, Scene
    from app.models.user import User


class MediaAsset(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Media library record pointing to files stored in object storage."""

    __tablename__ = "media_assets"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    media_type: Mapped[MediaType] = mapped_column(str_enum(MediaType), index=True, nullable=False)
    source_type: Mapped[MediaSourceType] = mapped_column(
        str_enum(MediaSourceType),
        default=MediaSourceType.AI_GENERATED,
        nullable=False,
    )
    storage_bucket: Mapped[str] = mapped_column(String(120), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(512), unique=True, nullable=False)
    thumbnail_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    duration_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)

    production_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("productions.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    episode_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("episodes.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    scene_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("scenes.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    character_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("characters.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    environment_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("environments.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    generation_job_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("generation_jobs.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )

    current_version: Mapped[int] = mapped_column(Integer, default=1, server_default="1")
    approval_status: Mapped[ApprovalStatus] = mapped_column(
        str_enum(ApprovalStatus),
        default=ApprovalStatus.PENDING,
        index=True,
        nullable=False,
    )
    uploaded_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    extra_metadata: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default=expression.text("'{}'::jsonb"),
        nullable=False,
    )

    production: Mapped[Production | None] = relationship(foreign_keys=[production_id])
    episode: Mapped[Episode | None] = relationship()
    scene: Mapped[Scene | None] = relationship()
    character: Mapped[Character | None] = relationship()
    environment: Mapped[Environment | None] = relationship()
    generation_job: Mapped[GenerationJob | None] = relationship(back_populates="produced_media")
    uploaded_by: Mapped[User] = relationship()
    versions: Mapped[list[MediaVersion]] = relationship(
        back_populates="media_asset",
        cascade="all, delete-orphan",
        order_by="MediaVersion.version_number",
    )
    approvals: Mapped[list[ApprovalRecord]] = relationship(
        back_populates="media_asset",
        cascade="all, delete-orphan",
    )
    comments: Mapped[list[ReviewComment]] = relationship(
        back_populates="media_asset",
        cascade="all, delete-orphan",
    )


class MediaVersion(UUIDPrimaryKeyMixin, Base):
    """Immutable version snapshot of a media asset."""

    __tablename__ = "media_versions"
    __table_args__ = (
        UniqueConstraint(
            "media_asset_id",
            "version_number",
            name="uq_media_versions_asset_version",
        ),
    )

    media_asset_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_assets.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    storage_key: Mapped[str] = mapped_column(String(512), nullable=False)
    thumbnail_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    generation_job_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("generation_jobs.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    change_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    media_asset: Mapped[MediaAsset] = relationship(back_populates="versions")
    generation_job: Mapped[GenerationJob | None] = relationship()
    created_by: Mapped[User] = relationship()


class ApprovalRecord(UUIDPrimaryKeyMixin, Base):
    """Review decision audit record for a media asset (and optional version)."""

    __tablename__ = "approval_records"

    media_asset_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_assets.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    media_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_versions.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    decision: Mapped[ApprovalDecision] = mapped_column(str_enum(ApprovalDecision), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    media_asset: Mapped[MediaAsset] = relationship(back_populates="approvals")
    media_version: Mapped[MediaVersion | None] = relationship()
    reviewer: Mapped[User] = relationship()


class ReviewComment(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Threaded feedback comment on a media asset, optionally anchored to a timestamp."""

    __tablename__ = "review_comments"

    media_asset_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_assets.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    parent_comment_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("review_comments.id", ondelete="CASCADE"),
        index=True,
        nullable=True,
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    timestamp_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)

    media_asset: Mapped[MediaAsset] = relationship(back_populates="comments")
    author: Mapped[User] = relationship()
    parent_comment: Mapped[ReviewComment | None] = relationship(
        remote_side="ReviewComment.id",
        back_populates="replies",
    )
    replies: Mapped[list[ReviewComment]] = relationship(
        back_populates="parent_comment",
        cascade="all, delete-orphan",
    )
