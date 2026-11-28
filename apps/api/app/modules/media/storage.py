from pathlib import Path

# Local studio storage root: apps/api/storage
STORAGE_ROOT = Path(__file__).resolve().parents[3] / "storage"
STORAGE_ROOT.mkdir(parents=True, exist_ok=True)


def save_local_file(storage_key: str, data: bytes) -> tuple[Path, int]:
    """Save bytes to local studio storage under storage_key and return (path, size)."""
    clean_key = storage_key.lstrip("/").replace("..", "")
    dest = STORAGE_ROOT / clean_key
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return dest, len(data)


def get_local_file_path(storage_key: str) -> Path:
    """Resolve a storage_key safely inside STORAGE_ROOT."""
    clean_key = storage_key.lstrip("/").replace("..", "")
    return (STORAGE_ROOT / clean_key).resolve()
