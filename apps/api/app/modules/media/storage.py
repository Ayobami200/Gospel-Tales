import base64
from pathlib import Path

from app.core.config import get_settings

# Local studio storage root: apps/api/storage
STORAGE_ROOT = Path(__file__).resolve().parents[3] / "storage"
STORAGE_ROOT.mkdir(parents=True, exist_ok=True)


def clean_storage_key(storage_key: str) -> str:
    """Normalize a storage key and strip query params or path traversal segments."""
    base_key = storage_key.split("?", 1)[0]
    return base_key.replace("..", "").lstrip("/\\")


def save_local_file(storage_key: str, data: bytes) -> tuple[Path, int]:
    """Save bytes to local studio storage under storage_key and return (path, size)."""
    clean_key = clean_storage_key(storage_key)
    dest = STORAGE_ROOT / clean_key
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return dest, len(data)


def get_local_file_path(storage_key: str) -> Path:
    """Resolve a storage_key safely inside STORAGE_ROOT."""
    clean_key = clean_storage_key(storage_key)
    return (STORAGE_ROOT / clean_key).resolve()


def resolve_public_or_data_uri(
    storage_key: str,
    mime_type: str = "image/jpeg",
) -> str | None:
    """
    Return a publicly reachable URL if PUBLIC_MEDIA_BASE_URL is configured,
    otherwise return a base64 data URI for local files so external AI APIs
    can consume character reference portraits without public hosting.
    """
    clean_key = clean_storage_key(storage_key)
    settings = get_settings()
    if settings.PUBLIC_MEDIA_BASE_URL:
        base = settings.PUBLIC_MEDIA_BASE_URL.rstrip("/")
        return f"{base}/api/v1/media/files/{clean_key}"

    local_path = get_local_file_path(clean_key)
    if not local_path.is_file():
        return None
    encoded = base64.b64encode(local_path.read_bytes()).decode("ascii")
    return f"data:{mime_type};base64,{encoded}"


def get_storage_stats() -> dict:
    """Inspect active storage configuration and local studio disk usage."""
    settings = get_settings()
    total_files = 0
    total_bytes = 0
    categories = {"references": 0, "renders": 0, "audio": 0, "other": 0}

    if STORAGE_ROOT.exists():
        for path in STORAGE_ROOT.rglob("*"):
            if path.is_file():
                total_files += 1
                size = path.stat().st_size
                total_bytes += size
                rel = path.relative_to(STORAGE_ROOT).as_posix()
                if rel.startswith("references/"):
                    categories["references"] += 1
                elif rel.startswith("renders/"):
                    categories["renders"] += 1
                elif rel.startswith("audio/"):
                    categories["audio"] += 1
                else:
                    categories["other"] += 1

    s3_configured = bool(
        settings.S3_BUCKET_NAME
        and settings.S3_ACCESS_KEY_ID
        and settings.S3_SECRET_ACCESS_KEY
    )
    return {
        "storage_backend": settings.STORAGE_BACKEND,
        "public_media_base_url": settings.PUBLIC_MEDIA_BASE_URL,
        "s3_endpoint_url": settings.S3_ENDPOINT_URL,
        "s3_bucket_name": settings.S3_BUCKET_NAME,
        "s3_region": settings.S3_REGION,
        "s3_configured": s3_configured,
        "video_provider": settings.VIDEO_PROVIDER,
        "max_daily_renders_per_user": settings.MAX_DAILY_RENDERS_PER_USER,
        "local_root": str(STORAGE_ROOT),
        "total_files": total_files,
        "total_bytes": total_bytes,
        "categories": categories,
    }
