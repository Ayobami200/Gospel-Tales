from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth,
    characters,
    environments,
    health,
    media,
    productions,
    scripts,
    storyboards,
    users,
)

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(productions.router, prefix="/productions", tags=["productions"])
api_router.include_router(scripts.router, prefix="/scripts", tags=["scripts"])
api_router.include_router(characters.router, prefix="/characters", tags=["characters"])
api_router.include_router(environments.router, prefix="/environments", tags=["environments"])
api_router.include_router(storyboards.router, prefix="/storyboards", tags=["storyboards"])
api_router.include_router(media.router, prefix="/media", tags=["media"])
