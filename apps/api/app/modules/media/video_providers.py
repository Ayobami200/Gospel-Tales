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


class ExternalVideoAPIAdapter:
    """
    Adapter for real-time external AI video generation APIs (Runway, Kling, Luma, Veo).
    Generates shot-by-shot clips (anchored by each shot's rendered storyboard frame and
    character/environment reference images), stitches them, and muxes edge-tts dialogue audio.
    """

    def __init__(self, slug: str) -> None:
        self.slug = slug

    def _find_shot_start_image(self, shot_id: object) -> str | None:
        for ext in ("jpg", "jpeg", "png", "webp"):
            candidate = STORAGE_ROOT / "renders" / "shots" / f"{shot_id}.{ext}"
            if candidate.is_file():
                mime = "image/png" if ext == "png" else "image/jpeg"
                return resolve_public_or_data_uri(f"renders/shots/{shot_id}.{ext}", mime)
        return None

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
                start_image = self._find_shot_start_image(sh.id)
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
            self._stitch_and_mux_dialogue,
            clip_bytes_list,
            scene,
        )
        return VideoRenderResult(
            video_bytes=final_bytes,
            mime_type="video/mp4",
            provider_slug=self.slug,
            external_job_id=",".join(external_ids) if external_ids else None,
        )

    def _stitch_and_mux_dialogue(self, clips: list[bytes], scene: Scene) -> bytes:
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


def get_video_provider_adapter(provider_slug: str | None = None) -> VideoProviderAdapter:
    """Resolve the active video provider adapter from Settings or explicit override."""
    slug = (provider_slug or get_settings().VIDEO_PROVIDER or "local_ffmpeg").strip().lower()
    if slug == "local_ffmpeg":
        return LocalFFmpegVideoAdapter()
    return ExternalVideoAPIAdapter(slug=slug)
