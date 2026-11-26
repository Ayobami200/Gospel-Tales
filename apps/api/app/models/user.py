from __future__ import annotations

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import RoleKey, str_enum

if TYPE_CHECKING:
    from app.models.production import Production, ProductionMember


class Role(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Application role definition for RBAC."""

    __tablename__ = "roles"

    key: Mapped[RoleKey] = mapped_column(str_enum(RoleKey), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    users: Mapped[list[User]] = relationship(back_populates="role")
    production_memberships: Mapped[list[ProductionMember]] = relationship(back_populates="role")


class User(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Application user profile linked to Supabase Auth."""

    __tablename__ = "users"

    supabase_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        unique=True,
        index=True,
        nullable=False,
    )
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    avatar_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    role_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("roles.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")

    role: Mapped[Role] = relationship(back_populates="users")
    created_productions: Mapped[list[Production]] = relationship(
        back_populates="created_by",
        foreign_keys="Production.created_by_id",
    )
    production_memberships: Mapped[list[ProductionMember]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
