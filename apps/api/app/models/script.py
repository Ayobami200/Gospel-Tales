from __future__ import annotations

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import EpisodeStatus, SceneStatus, SeasonStatus, str_enum

if TYPE_CHECKING:
    from app.models.character import Character
    from app.models.environment import Environment
    from app.models.production import Production
    from app.models.user import User


class Season(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Season grouping episodes within a series production."""

    __tablename__ = "seasons"
    __table_args__ = (
        UniqueConstraint("production_id", "season_number", name="uq_seasons_production_number"),
    )

    production_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("productions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    season_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[SeasonStatus] = mapped_column(
        str_enum(SeasonStatus),
        default=SeasonStatus.PLANNING,
        nullable=False,
    )

    production: Mapped[Production] = relationship(back_populates="seasons")
    episodes: Mapped[list[Episode]] = relationship(back_populates="season")


class Episode(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Episode or standalone film script container holding ordered scenes."""

    __tablename__ = "episodes"
    __table_args__ = (
        Index(
            "uq_episodes_season_number",
            "season_id",
            "episode_number",
            unique=True,
            postgresql_where=text("season_id IS NOT NULL"),
        ),
        Index(
            "uq_episodes_standalone_number",
            "production_id",
            "episode_number",
            unique=True,
            postgresql_where=text("season_id IS NULL"),
        ),
    )

    production_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("productions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    season_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("seasons.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    episode_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    synopsis: Mapped[str | None] = mapped_column(Text, nullable=True)
    script_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[EpisodeStatus] = mapped_column(
        str_enum(EpisodeStatus),
        default=EpisodeStatus.DRAFT,
        index=True,
        nullable=False,
    )
    created_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )

    production: Mapped[Production] = relationship(back_populates="episodes")
    season: Mapped[Season | None] = relationship(back_populates="episodes")
    created_by: Mapped[User] = relationship()
    scenes: Mapped[list[Scene]] = relationship(
        back_populates="episode",
        cascade="all, delete-orphan",
        order_by="Scene.scene_number",
    )


class Scene(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Structured script scene with environment, characters, direction, and status."""

    __tablename__ = "scenes"
    __table_args__ = (
        UniqueConstraint("episode_id", "scene_number", name="uq_scenes_episode_number"),
    )

    episode_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("episodes.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    scene_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    environment_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("environments.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    action: Mapped[str | None] = mapped_column(Text, nullable=True)
    emotional_tone: Mapped[str | None] = mapped_column(String(150), nullable=True)
    camera_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    lighting_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    audio_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    generation_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    rendered_video_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    status: Mapped[SceneStatus] = mapped_column(
        str_enum(SceneStatus),
        default=SceneStatus.DRAFT,
        index=True,
        nullable=False,
    )

    episode: Mapped[Episode] = relationship(back_populates="scenes")
    environment: Mapped[Environment | None] = relationship(back_populates="scenes")
    character_links: Mapped[list[SceneCharacter]] = relationship(
        back_populates="scene",
        cascade="all, delete-orphan",
    )
    dialogue_entries: Mapped[list[DialogueEntry]] = relationship(
        back_populates="scene",
        cascade="all, delete-orphan",
        order_by="DialogueEntry.line_order",
    )
    shots: Mapped[list[Shot]] = relationship(
        back_populates="scene",
        cascade="all, delete-orphan",
        order_by="Shot.shot_number",
    )

    @property
    def character_ids(self) -> list[uuid.UUID]:
        """IDs of Digital Actors explicitly cast into this scene."""
        return [link.character_id for link in self.character_links]


class SceneCharacter(UUIDPrimaryKeyMixin, Base):
    """Associates characters appearing in a scene."""

    __tablename__ = "scene_characters"
    __table_args__ = (
        UniqueConstraint("scene_id", "character_id", name="uq_scene_characters_scene_character"),
    )

    scene_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("scenes.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    character_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("characters.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    scene: Mapped[Scene] = relationship(back_populates="character_links")
    character: Mapped[Character] = relationship(back_populates="scene_links")


class DialogueEntry(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Ordered spoken or narrated dialogue line inside a scene."""

    __tablename__ = "dialogue_entries"
    __table_args__ = (
        UniqueConstraint("scene_id", "line_order", name="uq_dialogue_entries_scene_line_order"),
    )

    scene_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("scenes.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    character_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("characters.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    line_order: Mapped[int] = mapped_column(Integer, nullable=False)
    speaker_label: Mapped[str | None] = mapped_column(String(150), nullable=True)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    delivery_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    emotion: Mapped[str | None] = mapped_column(String(100), nullable=True)
    audio_media_asset_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_assets.id", ondelete="SET NULL"),
        nullable=True,
    )
    audio_url: Mapped[str | None] = mapped_column(String(512), nullable=True)

    scene: Mapped[Scene] = relationship(back_populates="dialogue_entries")
    character: Mapped[Character | None] = relationship(back_populates="dialogue_entries")


class Shot(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Individual storyboard shot/frame inside a scene with compiled AI prompt."""

    __tablename__ = "shots"
    __table_args__ = (
        UniqueConstraint("scene_id", "shot_number", name="uq_shots_scene_shot_number"),
    )

    scene_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("scenes.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    shot_number: Mapped[int] = mapped_column(Integer, nullable=False)
    shot_type: Mapped[str] = mapped_column(
        String(80), default="Medium Shot", server_default="Medium Shot", nullable=False
    )
    camera_angle: Mapped[str | None] = mapped_column(String(120), nullable=True)
    camera_movement: Mapped[str | None] = mapped_column(String(120), nullable=True)
    visual_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    compiled_prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    duration_seconds: Mapped[float | None] = mapped_column(
        Float, default=4.0, server_default="4.0", nullable=True
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    media_asset_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("media_assets.id", ondelete="SET NULL"),
        nullable=True,
    )
    rendered_image_url: Mapped[str | None] = mapped_column(String(512), nullable=True)

    scene: Mapped[Scene] = relationship(back_populates="shots")
