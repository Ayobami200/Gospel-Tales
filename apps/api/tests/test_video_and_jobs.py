import asyncio
import uuid
from datetime import UTC, datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest

from app.core.auth import get_current_user
from app.db.session import get_db
from app.main import app
from app.models.enums import GenerationStatus, GenerationType
from app.modules.media import jobs as jobs_module
from app.modules.media.video_compiler import compile_episode_to_mp4, compile_scene_to_mp4
from app.modules.media.video_providers import (
    ExternalVideoAPIAdapter,
    GrokVideoAdapter,
    LocalFFmpegVideoAdapter,
    get_video_provider_adapter,
)


def _make_mock_scene(scene_number: int = 1, title: str = "Sea of Galilee") -> SimpleNamespace:
    scene_id = uuid.uuid4()
    shot1 = SimpleNamespace(
        id=uuid.uuid4(),
        shot_number=1,
        shot_type="Wide Shot",
        visual_description="Wooden boat on calm morning water.",
        compiled_prompt="Wide Shot, Wooden boat on calm morning water.",
        duration_seconds=2,
    )
    return SimpleNamespace(
        id=scene_id,
        scene_number=scene_number,
        title=title,
        action="Dawn breaks over the Sea of Galilee.",
        shots=[shot1],
        dialogue_entries=[],
    )


def test_compile_scene_and_episode_to_mp4() -> None:
    scene1 = _make_mock_scene(1, "Scene One")
    scene2 = _make_mock_scene(2, "Scene Two")

    scene_mp4 = compile_scene_to_mp4(scene1)  # type: ignore[arg-type]
    assert len(scene_mp4) > 1000
    assert b"ftyp" in scene_mp4[:64]

    episode_mp4 = compile_episode_to_mp4([scene1, scene2])  # type: ignore[arg-type]
    assert len(episode_mp4) > 1000
    assert b"ftyp" in episode_mp4[:64]


def test_video_provider_adapter_resolution_and_missing_key(monkeypatch) -> None:
    local = get_video_provider_adapter("local_ffmpeg")
    assert isinstance(local, LocalFFmpegVideoAdapter)

    ext = get_video_provider_adapter("runway")
    assert isinstance(ext, ExternalVideoAPIAdapter)
    grok = get_video_provider_adapter("grok")
    assert isinstance(grok, GrokVideoAdapter)
    monkeypatch.setenv("VIDEO_API_KEY", "")
    monkeypatch.setenv("VIDEO_API_BASE_URL", "")
    monkeypatch.setenv("XAI_API_KEY", "")
    from app.core.config import get_settings

    get_settings.cache_clear()
    try:
        with pytest.raises(RuntimeError, match="VIDEO_API_KEY"):
            asyncio.run(ext.render_scene(_make_mock_scene()))  # type: ignore[arg-type]
        with pytest.raises(RuntimeError, match="XAI_API_KEY"):
            asyncio.run(grok.render_scene(_make_mock_scene()))  # type: ignore[arg-type]
    finally:
        get_settings.cache_clear()


def test_grok_video_adapter_submits_polls_and_downloads(monkeypatch) -> None:
    monkeypatch.setenv("XAI_API_KEY", "xai-test-key")
    from app.core.config import get_settings

    get_settings.cache_clear()

    class MockResp:
        def __init__(self, json_data=None, content: bytes = b"") -> None:
            self._json = json_data or {}
            self.content = content

        def raise_for_status(self) -> None:
            return None

        def json(self):
            return self._json

    class MockAsyncClient:
        def __init__(self, *args, **kwargs) -> None:
            self.calls: list[tuple[str, str]] = []

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        async def post(self, url, json=None, headers=None):
            self.calls.append(("POST", url))
            assert json["model"] == "grok-imagine-video-1.5"
            assert json["aspect_ratio"] == "16:9"
            assert json["reference_images"] == ["data:image/jpeg;base64,abc"]
            return MockResp({"request_id": "req_123"})

        async def get(self, url, headers=None):
            self.calls.append(("GET", url))
            if url.endswith("/videos/req_123"):
                return MockResp({"status": "done", "video": {"url": "https://vidgen.x.ai/out.mp4"}})
            return MockResp(content=b"\x00\x00\x00\x18ftypmp42mockgrokvideo")

    monkeypatch.setattr(httpx, "AsyncClient", MockAsyncClient)
    try:
        grok = get_video_provider_adapter("grok")
        result = asyncio.run(
            grok.render_scene(
                _make_mock_scene(),  # type: ignore[arg-type]
                reference_image_uris=["data:image/jpeg;base64,abc"],
            )
        )
        assert result.provider_slug == "grok"
        assert result.external_job_id == "req_123"
        assert b"ftypmp42" in result.video_bytes
    finally:
        get_settings.cache_clear()


def test_async_compile_deduplicates_active_job(monkeypatch) -> None:
    async def _run() -> None:
        scene_id = uuid.uuid4()
        user_id = uuid.uuid4()
        active_job = SimpleNamespace(
            id=uuid.uuid4(),
            generation_type=GenerationType.VIDEO,
            status=GenerationStatus.PROCESSING,
            production_id=None,
            episode_id=uuid.uuid4(),
            scene_id=scene_id,
            external_job_id=None,
            error_message=None,
            usage_metadata={"provider": "local_ffmpeg"},
            started_at=datetime.now(UTC),
            completed_at=None,
            created_at=datetime.now(UTC),
        )

        mock_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = SimpleNamespace(
            id=scene_id, episode_id=uuid.uuid4(), title="Scene 1", action=""
        )
        mock_session.execute.return_value = mock_result

        monkeypatch.setattr(jobs_module, "find_active_scene_job", AsyncMock(return_value=active_job))
        from app.api.v1.endpoints import media as media_endpoint

        monkeypatch.setattr(media_endpoint, "find_active_scene_job", AsyncMock(return_value=active_job))

        app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=user_id)
        app.dependency_overrides[get_db] = lambda: mock_session
        try:
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                resp = await client.post(f"/api/v1/media/scenes/{scene_id}/compile-video-async")
            assert resp.status_code == 202
            data = resp.json()
            assert data["id"] == str(active_job.id)
            assert data["status"] == "processing"
        finally:
            app.dependency_overrides.clear()

    asyncio.run(_run())


def test_async_compile_enforces_daily_quota(monkeypatch) -> None:
    async def _run() -> None:
        scene_id = uuid.uuid4()
        user_id = uuid.uuid4()

        mock_session = AsyncMock()
        scene_result = MagicMock()
        scene_result.scalar_one_or_none.return_value = SimpleNamespace(
            id=scene_id, episode_id=uuid.uuid4(), title="Scene 1", action=""
        )
        count_result = MagicMock()
        count_result.scalar_one.return_value = 999
        mock_session.execute.side_effect = [scene_result, count_result]

        from app.api.v1.endpoints import media as media_endpoint

        monkeypatch.setattr(media_endpoint, "find_active_scene_job", AsyncMock(return_value=None))

        app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=user_id)
        app.dependency_overrides[get_db] = lambda: mock_session
        try:
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                resp = await client.post(f"/api/v1/media/scenes/{scene_id}/compile-video-async")
            assert resp.status_code == 429
        finally:
            app.dependency_overrides.clear()

    asyncio.run(_run())
