import asyncio
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import async_session_factory
from app.models.enums import RoleKey
from app.models.user import Role

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

STANDARD_ROLES: list[dict[str, str]] = [
    {
        "key": RoleKey.SUPER_ADMIN,
        "name": "Super Admin",
        "description": "Unrestricted administrative access to all resources and settings.",
    },
    {
        "key": RoleKey.PRODUCTION_MANAGER,
        "name": "Production Manager",
        "description": "Creates productions, schedules episodes, and assigns team members.",
    },
    {
        "key": RoleKey.SCRIPTWRITER,
        "name": "Scriptwriter",
        "description": "Authors and edits episodes, structured scene breakdowns, and dialogue.",
    },
    {
        "key": RoleKey.CREATIVE_DIRECTOR,
        "name": "Creative Director",
        "description": "Approves characters, environments, and generated creative media.",
    },
    {
        "key": RoleKey.AI_OPERATOR,
        "name": "AI Generation Operator",
        "description": "Configures prompts and triggers image, video, and audio AI generations.",
    },
    {
        "key": RoleKey.EDITOR,
        "name": "Editor",
        "description": "Selects, reviews versions, and exports approved assets for editors.",
    },
    {
        "key": RoleKey.REVIEWER,
        "name": "Reviewer / Viewer",
        "description": "Read-only access with ability to leave review comments and feedback.",
    },
]


async def seed_roles(session: AsyncSession) -> None:
    """Idempotently seed the standard roles into the database."""
    logger.info("Checking and seeding standard application roles...")
    for role_data in STANDARD_ROLES:
        result = await session.execute(select(Role).where(Role.key == role_data["key"]))
        existing_role = result.scalar_one_or_none()

        if existing_role is None:
            new_role = Role(
                key=role_data["key"],
                name=role_data["name"],
                description=role_data["description"],
            )
            session.add(new_role)
            logger.info("Added role: %s (%s)", role_data["name"], role_data["key"].value)
        else:
            # Keep name/description up to date
            existing_role.name = role_data["name"]
            existing_role.description = role_data["description"]
            logger.info("Role already exists, updated description: %s", role_data["name"])

    await session.commit()
    logger.info("Role seeding completed successfully.")


async def main() -> None:
    async with async_session_factory() as session:
        await seed_roles(session)


if __name__ == "__main__":
    asyncio.run(main())
