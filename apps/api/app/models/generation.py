from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, UniqueConstraint, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import expression

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import GenerationStatus, GenerationType, str_enum

if TYPE_CHECKING:
    from app.models.character import Character
    from app.models.environment import Environment
    from app.models.media import MediaAsset
    from app.models.production import Production
    from app.models.script import DialogueEntry, Episode, Scene
    from app.models.user import User


class AIProvider(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Registered third-party or mock AI generation provider."""

    __tablename__ = "ai_providers"

    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    capabilities: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default=expression.text("'{}'::jsonb"),
        nullable=False,
    )
    config_metadata: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default=expression.text("'{}'::jsonb"),
        nullable=False,
    )

    models: Mapped[list[AIModel]] = relationship(
        back_populates="provider",
        cascade="all, delete-orphan",
    )
    generation_jobs: Mapped[list[GenerationJob]] = relationship(back_populates="provider")


class AIModel(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Specific model offered by an AI provider for a generation category."""

    __tablename__ = "ai_models"
    __table_args__ = (
        UniqueConstraint("provider_id", "model_key", name="uq_ai_models_provider_model_key"),
    )

    provider_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("ai_providers.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    model_key: Mapped[str] = mapped_column(String(150), nullable=False)
    display_name: Mapped[str] = mapped_column(String(150), nullable=False)
    generation_type: Mapped[GenerationType] = mapped_column(
        str_enum(GenerationType),
        index=True,
        nullable=False,
    )
    default_params: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default=expression.text("'{}'::jsonb"),
        nullable=False,
    )
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")

    provider: Mapped[AIProvider] = relationship(back_populates="models")
    generation_jobs: Mapped[list[GenerationJob]] = relationship(back_populates="model")


class GenerationJob(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Asynchronous AI generation request processed by Celery workers."""

    __tablename__ = "generation_jobs"

    generation_type: Mapped[GenerationType] = mapped_column(
        str_enum(GenerationType),
        index=True,
        nullable=False,
    )
    provider_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("ai_providers.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    model_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("ai_models.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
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
    dialogue_entry_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("dialogue_entries.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    requested_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    negative_prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    parameters: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default=expression.text("'{}'::jsonb"),
        nullable=False,
    )
    status: Mapped[GenerationStatus] = mapped_column(
        str_enum(GenerationStatus),
        default=GenerationStatus.PENDING,
        index=True,
        nullable=False,
    )
    external_job_id: Mapped[str | None] = mapped_column(String(200), index=True, nullable=True)
    celery_task_id: Mapped[str | None] = mapped_column(String(200), index=True, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    usage_metadata: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default=expression.text("'{}'::jsonb"),
        nullable=False,
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    provider: Mapped[AIProvider] = relationship(back_populates="generation_jobs")
    model: Mapped[AIModel | None] = relationship(back_populates="generation_jobs")
    production: Mapped[Production | None] = relationship()
    episode: Mapped[Episode | None] = relationship()
    scene: Mapped[Scene | None] = relationship()
    dialogue_entry: Mapped[DialogueEntry | None] = relationship()
    requested_by: Mapped[User] = relationship()
    character_refs: Mapped[list[GenerationJobCharacter]] = relationship(
        back_populates="generation_job",
        cascade="all, delete-orphan",
    )
    environment_refs: Mapped[list[GenerationJobEnvironment]] = relationship(
        back_populates="generation_job",
        cascade="all, delete-orphan",
    )
    produced_media: Mapped[list[MediaAsset]] = relationship(back_populates="generation_job")


class GenerationJobCharacter(UUIDPrimaryKeyMixin, Base):
    """Character and reference image attached to a generation job."""

    __tablename__ = "generation_job_characters"
    __table_args__ = (
        UniqueConstraint(
            "generation_job_id",
            "character_id",
            name="uq_generation_job_characters_job_character",
        ),
    )

    generation_job_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("generation_jobs.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    character_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("characters.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    reference_media_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_assets.id", ondelete="SET NULL"),
        nullable=True,
    )

    generation_job: Mapped[GenerationJob] = relationship(back_populates="character_refs")
    character: Mapped[Character] = relationship()
    reference_media: Mapped[MediaAsset | None] = relationship()


class GenerationJobEnvironment(UUIDPrimaryKeyMixin, Base):
    """Environment and reference image attached to a generation job."""

    __tablename__ = "generation_job_environments"
    __table_args__ = (
        UniqueConstraint(
            "generation_job_id",
            "environment_id",
            name="uq_generation_job_environments_job_environment",
        ),
    )

    generation_job_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("generation_jobs.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    environment_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("environments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    reference_media_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_assets.id", ondelete="SET NULL"),
        nullable=True,
    )

    generation_job: Mapped[GenerationJob] = relationship(back_populates="environment_refs")
    environment: Mapped[Environment] = relationship()
    reference_media: Mapped[MediaAsset | None] = relationship()
