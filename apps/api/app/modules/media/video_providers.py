from __future__ import annotations

import asyncio
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

import httpx
import imageio_ffmpeg

from app.core.config import get_settings
from app.models.script import Scene
from app.modules.media.storage import STORAGE_ROOT, resolve_public_or_data_uri
from app.modules.media.video_compiler import compile_scene_to_mp4


@dataclass(slots=True)
class VideoRenderResult:
    """Result returned by a video generation adapter."""

    video_bytes: bytes
    mime_type: str
    provider_slug: str
    external_job_id: str | None = None


class VideoProviderAdapter(Protocol):
    """Protocol for local and external AI video generation providers."""

    slug: str

    async def render_scene(
        self,
        scene: Scene,
        *,
        reference_image_uris: list[str] | None = None,
    ) -> VideoRenderResult: ...


class LocalFFmpegVideoAdapter:
    """Zero-cost local MP4 animatic renderer using Pillow + bundled FFmpeg."""

    slug = "local_ffmpeg"

    async def render_scene(
        self,
        scene: Scene,
        *,
        reference_image_uris: list[str] | None = None,
    ) -> VideoRenderResult:
        import asyncio

        mp4_bytes = await asyncio.to_thread(compile_scene_to_mp4, scene)
        return VideoRenderResult(
            video_bytes=mp4_bytes,
            mime_type="video/mp4",
            provider_slug=self.slug,
        )


def _stitch_and_mux_dialogue(clips: list[bytes], scene: Scene) -> bytes:
    """Concatenate per-shot MP4 clips and mux edge-tts dialogue MP3s when present."""
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    dialogues = sorted(scene.dialogue_entries, key=lambda d: d.line_order)
    audio_files = [
        STORAGE_ROOT / "audio" / "dialogue" / f"{d.id}.mp3"
        for d in dialogues
        if (STORAGE_ROOT / "audio" / "dialogue" / f"{d.id}.mp3").is_file()
    ]

    if len(clips) == 1 and not audio_files:
        return clips[0]

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        clip_paths: list[Path] = []
        for idx, data in enumerate(clips):
            p = tmp_dir / f"clip_{idx}.mp4"
            p.write_bytes(data)
            clip_paths.append(p)

        video_list = tmp_dir / "clips.txt"
        video_list.write_text(
            "\n".join(f"file '{p.as_posix()}'" for p in clip_paths),
            encoding="utf-8",
        )
        stitched = tmp_dir / "stitched.mp4"
        cmd_concat = [
            ffmpeg_exe,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(video_list),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-pix_fmt",
            "yuv420p",
            "-an",
            str(stitched),
        ]
        proc = subprocess.run(cmd_concat, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not stitched.is_file():
            raise RuntimeError(f"Shot clip stitching failed: {proc.stderr[-400:]}")

        if not audio_files:
            return stitched.read_bytes()

        audio_list = tmp_dir / "audio.txt"
        audio_list.write_text(
            "\n".join(f"file '{p.as_posix()}'" for p in audio_files),
            encoding="utf-8",
        )
        out_mp4 = tmp_dir / "final.mp4"
        cmd_mux = [
            ffmpeg_exe,
            "-y",
            "-i",
            str(stitched),
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(audio_list),
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(out_mp4),
        ]
        proc2 = subprocess.run(cmd_mux, capture_output=True, text=True, check=False)
        if proc2.returncode != 0 or not out_mp4.is_file():
            raise RuntimeError(f"Dialogue audio muxing failed: {proc2.stderr[-400:]}")
        return out_mp4.read_bytes()


def _find_shot_start_image(shot_id: object) -> str | None:
    """Resolve a rendered shot storyboard frame as a public URL or base64 data URI."""
    for ext in ("jpg", "jpeg", "png", "webp"):
        candidate = STORAGE_ROOT / "renders" / "shots" / f"{shot_id}.{ext}"
        if candidate.is_file():
            mime = "image/png" if ext == "png" else "image/jpeg"
            return resolve_public_or_data_uri(f"renders/shots/{shot_id}.{ext}", mime)
    return None


class GrokVideoAdapter:
    """
    xAI Grok Imagine Video adapter (grok-imagine-video-1.5 / grok-imagine-video-1.5-lite).
    Submits async shot jobs to POST /v1/videos/generations and polls GET /v1/videos/{request_id}.
    """

    def __init__(self, slug: str = "grok") -> None:
        self.slug = slug

    async def render_scene(
        self,
        scene: Scene,
        *,
        reference_image_uris: list[str] | None = None,
    ) -> VideoRenderResult:
        settings = get_settings()
        api_key = settings.XAI_API_KEY or settings.VIDEO_API_KEY
        if not api_key:
            raise RuntimeError(
                "xAI Grok video generation requires XAI_API_KEY (or VIDEO_API_KEY) in apps/api/.env."
            )

        shots = sorted(scene.shots, key=lambda s: s.shot_number)
        if not shots:
            raise RuntimeError("Scene has no shots to send to xAI Grok Video API.")

        model = (
            "grok-imagine-video-1.5-lite"
            if self.slug == "grok_lite"
            else (settings.XAI_VIDEO_MODEL or "grok-imagine-video-1.5")
        )
        base_url = (settings.XAI_API_BASE_URL or "https://api.x.ai/v1").rstrip("/")
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

        clip_bytes_list: list[bytes] = []
        request_ids: list[str] = []
        refs = (reference_image_uris or [])[:14]

        async with httpx.AsyncClient(
            timeout=float(settings.VIDEO_REQUEST_TIMEOUT_SECONDS)
        ) as client:
            for sh in shots:
                prompt = sh.compiled_prompt or sh.visual_description or scene.action or scene.title
                payload: dict[str, object] = {
                    "model": model,
                    "prompt": prompt[:2000],
                    "duration": max(1, min(int(sh.duration_seconds or 5), 15)),
                    "resolution": "720p",
                    "aspect_ratio": "16:9",
                }
                start_image = _find_shot_start_image(sh.id)
                if start_image:
                    payload["image"] = start_image
                if refs:
                    payload["reference_images"] = refs

                submit_resp = await client.post(
                    f"{base_url}/videos/generations",
                    json=payload,
                    headers=headers,
                )
                submit_resp.raise_for_status()
                submit_data = submit_resp.json()
                request_id = submit_data.get("request_id") or submit_data.get("id")
                if not request_id:
                    raise RuntimeError("xAI Grok response did not include 'request_id'.")
                request_ids.append(str(request_id))

                # Poll GET /videos/{request_id} until completed/done
                video_url: str | None = None
                for _ in range(90):
                    poll_resp = await client.get(
                        f"{base_url}/videos/{request_id}",
                        headers=headers,
                    )
                    poll_resp.raise_for_status()
                    poll_data = poll_resp.json()
                    status_val = str(poll_data.get("status", "")).lower()
                    if status_val in {"done", "completed"}:
                        video_obj = poll_data.get("video")
                        if isinstance(video_obj, dict):
                            video_url = video_obj.get("url")
                        video_url = video_url or poll_data.get("video_url")
                        break
                    if status_val in {"failed", "error", "cancelled", "expired"}:
                        raise RuntimeError(
                            f"xAI Grok video job {request_id} failed: {poll_data.get('error') or status_val}"
                        )
                    await asyncio.sleep(3.0)

                if not video_url:
                    raise RuntimeError(f"xAI Grok video job {request_id} timed out or returned no video URL.")

                dl_resp = await client.get(video_url)
                dl_resp.raise_for_status()
                clip_bytes_list.append(dl_resp.content)

        final_bytes = await asyncio.to_thread(
            _stitch_and_mux_dialogue,
            clip_bytes_list,
            scene,
        )
        return VideoRenderResult(
            video_bytes=final_bytes,
            mime_type="video/mp4",
            provider_slug=self.slug,
            external_job_id=",".join(request_ids),
        )


class ExternalVideoAPIAdapter:
    """
    Adapter for real-time external AI video generation APIs (Runway, Kling, Luma, Veo).
    Generates shot-by-shot clips (anchored by each shot's rendered storyboard frame and
    character/environment reference images), stitches them, and muxes edge-tts dialogue audio.
    """

    def __init__(self, slug: str) -> None:
        self.slug = slug

    async def render_scene(
        self,
        scene: Scene,
        *,
        reference_image_uris: list[str] | None = None,
    ) -> VideoRenderResult:
        settings = get_settings()
        if not settings.VIDEO_API_KEY or not settings.VIDEO_API_BASE_URL:
            raise RuntimeError(
                f"External video provider '{self.slug}' requires VIDEO_API_KEY and VIDEO_API_BASE_URL."
            )

        shots = sorted(scene.shots, key=lambda s: s.shot_number)
        if not shots:
            raise RuntimeError("Scene has no shots to send to external video API.")

        headers = {
            "Authorization": f"Bearer {settings.VIDEO_API_KEY}",
            "Content-Type": "application/json",
        }
        clip_bytes_list: list[bytes] = []
        external_ids: list[str] = []

        async with httpx.AsyncClient(
            timeout=float(settings.VIDEO_REQUEST_TIMEOUT_SECONDS)
        ) as client:
            for sh in shots:
                prompt = sh.compiled_prompt or sh.visual_description or scene.action or scene.title
                start_image = _find_shot_start_image(sh.id)
                payload = {
                    "provider": self.slug,
                    "scene_id": str(scene.id),
                    "shot_id": str(sh.id),
                    "prompt": prompt[:2000],
                    "duration_seconds": int(sh.duration_seconds or 4),
                    "start_image": start_image,
                    "reference_images": reference_image_uris or [],
                    "aspect_ratio": "16:9",
                }
                resp = await client.post(
                    f"{settings.VIDEO_API_BASE_URL.rstrip('/')}/generations",
                    json=payload,
                    headers=headers,
                )
                resp.raise_for_status()
                data = resp.json()
                video_url = data.get("video_url")
                if not video_url:
                    raise RuntimeError("External video API response did not include 'video_url'.")
                if data.get("id"):
                    external_ids.append(str(data["id"]))
                video_resp = await client.get(video_url)
                video_resp.raise_for_status()
                clip_bytes_list.append(video_resp.content)

        final_bytes = await asyncio.to_thread(
            _stitch_and_mux_dialogue,
            clip_bytes_list,
            scene,
        )
        return VideoRenderResult(
            video_bytes=final_bytes,
            mime_type="video/mp4",
            provider_slug=self.slug,
            external_job_id=",".join(external_ids) if external_ids else None,
        )


def get_video_provider_adapter(provider_slug: str | None = None) -> VideoProviderAdapter:
    """Resolve the active video provider adapter from Settings or explicit override."""
    slug = (provider_slug or get_settings().VIDEO_PROVIDER or "local_ffmpeg").strip().lower()
    if slug == "local_ffmpeg":
        return LocalFFmpegVideoAdapter()
    if slug in {"grok", "grok_lite"}:
        return GrokVideoAdapter(slug=slug)
    return ExternalVideoAPIAdapter(slug=slug)
