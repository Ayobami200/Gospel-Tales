from pathlib import Path

from app.core.config import Settings
from app.modules.media import storage


def test_settings_parses_non_boolean_debug_strings() -> None:
    assert Settings(DEBUG="release").DEBUG is False
    assert Settings(DEBUG="production").DEBUG is False
    assert Settings(DEBUG="0").DEBUG is False
    assert Settings(DEBUG="dev").DEBUG is True
    assert Settings(DEBUG="true").DEBUG is True


def test_settings_media_and_quota_defaults() -> None:
    s = Settings(DEBUG=False)
    assert s.VIDEO_PROVIDER == "local_ffmpeg"
    assert s.STORAGE_BACKEND == "local"
    assert s.MAX_DAILY_RENDERS_PER_USER >= 1


def test_local_storage_save_and_data_uri(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(storage, "STORAGE_ROOT", tmp_path)
    monkeypatch.setenv("PUBLIC_MEDIA_BASE_URL", "")
    from app.core.config import get_settings

    get_settings.cache_clear()
    try:
        dest, size = storage.save_local_file("../references/test.jpg", b"\xff\xd8\xff\xe0test")
        assert dest.is_file()
        assert size == 8
        assert ".." not in str(dest.relative_to(tmp_path))

        uri = storage.resolve_public_or_data_uri("references/test.jpg", "image/jpeg")
        assert uri is not None
        assert uri.startswith("data:image/jpeg;base64,")
    finally:
        get_settings.cache_clear()
