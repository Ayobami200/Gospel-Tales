from enum import StrEnum

from sqlalchemy import Enum


def str_enum(enum_cls: type[StrEnum], *, length: int = 50) -> Enum:
    """Create a portable VARCHAR + CHECK SQLAlchemy Enum storing enum string values."""
    return Enum(
        enum_cls,
        native_enum=False,
        length=length,
        values_callable=lambda items: [item.value for item in items],
    )


class RoleKey(StrEnum):
    SUPER_ADMIN = "super_admin"
    PRODUCTION_MANAGER = "production_manager"
    SCRIPTWRITER = "scriptwriter"
    CREATIVE_DIRECTOR = "creative_director"
    AI_OPERATOR = "ai_operator"
    EDITOR = "editor"
    REVIEWER = "reviewer"


class ProductionType(StrEnum):
    FILM = "film"
    SERIES = "series"
    SHORT_FILM = "short_film"
    DOCUMENTARY = "documentary"
    OTHER = "other"


class ProductionStatus(StrEnum):
    PLANNING = "planning"
    PRE_PRODUCTION = "pre_production"
    IN_PRODUCTION = "in_production"
    POST_PRODUCTION = "post_production"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class SeasonStatus(StrEnum):
    PLANNING = "planning"
    IN_PRODUCTION = "in_production"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class EpisodeStatus(StrEnum):
    DRAFT = "draft"
    WRITING = "writing"
    IN_REVIEW = "in_review"
    APPROVED = "approved"
    IN_PRODUCTION = "in_production"
    COMPLETED = "completed"


class SceneStatus(StrEnum):
    DRAFT = "draft"
    READY = "ready"
    GENERATING = "generating"
    REVIEW = "review"
    APPROVED = "approved"


class CharacterReferenceType(StrEnum):
    FACE = "face"
    FULL_BODY = "full_body"
    TURNAROUND = "turnaround"
    OUTFIT = "outfit"
    EXPRESSION = "expression"
    OTHER = "other"


class EnvironmentReferenceType(StrEnum):
    ESTABLISHING = "establishing"
    INTERIOR = "interior"
    LIGHTING = "lighting"
    PROP_DETAIL = "prop_detail"
    OTHER = "other"


class GenerationType(StrEnum):
    IMAGE = "image"
    VIDEO = "video"
    VOICE = "voice"
    AUDIO = "audio"


class GenerationStatus(StrEnum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class MediaType(StrEnum):
    IMAGE = "image"
    VIDEO = "video"
    VOICE = "voice"
    AUDIO = "audio"


class MediaSourceType(StrEnum):
    AI_GENERATED = "ai_generated"
    UPLOADED = "uploaded"
    REFERENCE = "reference"


class ApprovalStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    CHANGES_REQUESTED = "changes_requested"


class ApprovalDecision(StrEnum):
    APPROVED = "approved"
    REJECTED = "rejected"
    CHANGES_REQUESTED = "changes_requested"
