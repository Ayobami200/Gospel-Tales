from fastapi import APIRouter, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from redis.asyncio import from_url as redis_from_url
from sqlalchemy import text

from app.core.config import get_settings
from app.db.session import engine

router = APIRouter()


class HealthResponse(BaseModel):
    """Liveness response schema."""

    status: str
    app: str
    environment: str


class ReadinessResponse(BaseModel):
    """Readiness response schema reporting backing service checks."""

    status: str
    database: str
    redis: str


@router.get("/health", response_model=HealthResponse, summary="Liveness check")
async def health_check() -> HealthResponse:
    """Return service liveness status."""
    settings = get_settings()
    return HealthResponse(
        status="ok",
        app=settings.APP_NAME,
        environment=settings.APP_ENV,
    )


@router.get(
    "/health/ready",
    response_model=ReadinessResponse,
    summary="Readiness check",
    responses={status.HTTP_503_SERVICE_UNAVAILABLE: {"model": ReadinessResponse}},
)
async def readiness_check() -> JSONResponse | ReadinessResponse:
    """Verify connectivity to PostgreSQL and Redis."""
    settings = get_settings()
    db_status = "ok"
    redis_status = "ok"

    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception:
        db_status = "unavailable"

    redis_client = redis_from_url(settings.REDIS_URL, socket_connect_timeout=2)
    try:
        await redis_client.ping()
    except Exception:
        redis_status = "unavailable"
    finally:
        await redis_client.aclose()

    is_ready = db_status == "ok" and redis_status == "ok"
    payload = ReadinessResponse(
        status="ok" if is_ready else "degraded",
        database=db_status,
        redis=redis_status,
    )
    if not is_ready:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload.model_dump(),
        )
    return payload
