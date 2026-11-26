from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest

from app.api.v1.endpoints import health
from app.main import app


@pytest.mark.asyncio
async def test_health_check() -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/v1/health")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["app"] == "GospelTales API"
    assert data["environment"] == "development"


@pytest.mark.asyncio
async def test_readiness_check_healthy(monkeypatch: pytest.MonkeyPatch) -> None:
    mock_conn = AsyncMock()
    mock_connect_ctx = AsyncMock()
    mock_connect_ctx.__aenter__.return_value = mock_conn
    mock_connect_ctx.__aexit__.return_value = None

    mock_engine = MagicMock()
    mock_engine.connect.return_value = mock_connect_ctx
    monkeypatch.setattr(health, "engine", mock_engine)

    mock_redis = AsyncMock()
    mock_redis.ping.return_value = True
    monkeypatch.setattr(health, "redis_from_url", MagicMock(return_value=mock_redis))

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/v1/health/ready")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "database": "ok",
        "redis": "ok",
    }
    mock_conn.execute.assert_awaited_once()
    mock_redis.ping.assert_awaited_once()
    mock_redis.aclose.assert_awaited_once()


@pytest.mark.asyncio
async def test_readiness_check_degraded(monkeypatch: pytest.MonkeyPatch) -> None:
    mock_connect_ctx = AsyncMock()
    mock_connect_ctx.__aenter__.side_effect = ConnectionRefusedError("db down")
    mock_engine = MagicMock()
    mock_engine.connect.return_value = mock_connect_ctx
    monkeypatch.setattr(health, "engine", mock_engine)

    mock_redis = AsyncMock()
    mock_redis.ping.side_effect = ConnectionError("redis down")
    monkeypatch.setattr(health, "redis_from_url", MagicMock(return_value=mock_redis))

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/v1/health/ready")

    assert response.status_code == 503
    assert response.json() == {
        "status": "degraded",
        "database": "unavailable",
        "redis": "unavailable",
    }
    mock_redis.aclose.assert_awaited_once()
