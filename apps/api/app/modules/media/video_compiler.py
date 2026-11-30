import subprocess
import tempfile
import textwrap
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

from app.models.script import Scene
from app.modules.media.storage import STORAGE_ROOT

VIDEO_WIDTH = 1280
VIDEO_HEIGHT = 720
FPS = 24


def _render_slate_png(dest: Path, title: str, subtitle: str) -> None:
    """Create a 1280x720 dark studio slate PNG using Pillow."""
    img = Image.new("RGB", (VIDEO_WIDTH, VIDEO_HEIGHT), (15, 14, 20))
    draw = ImageDraw.Draw(img)

    # Subtle gold border
    draw.rectangle(
        [(36, 36), (VIDEO_WIDTH - 36, VIDEO_HEIGHT - 36)],
        outline=(217, 119, 6),
        width=2,
    )

    font_title = ImageFont.load_default(size=30)
    font_body = ImageFont.load_default(size=22)

    draw.text((72, 80), "GOSPELTALES STUDIO · SCENE RENDER", fill=(245, 158, 11), font=font_body)
    draw.text((72, 130), title[:68], fill=(244, 244, 245), font=font_title)

    wrapped = textwrap.wrap(subtitle or "", width=72)[:8]
    y = 210
    for line in wrapped:
        draw.text((72, y), line, fill=(161, 161, 170), font=font_body)
        y += 34

    img.save(dest, format="PNG")


def _prepare_shot_png(shot_image_path: Path | None, dest: Path, title: str, desc: str) -> None:
    """Load an existing JPG/PNG shot frame and fit to 1280x720 PNG, or fall back to slate."""
    if shot_image_path and shot_image_path.is_file() and shot_image_path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
        try:
            with Image.open(shot_image_path) as im:
                rgb = im.convert("RGB")
                # Cover-fit 1280x720
                src_ratio = rgb.width / rgb.height
                dst_ratio = VIDEO_WIDTH / VIDEO_HEIGHT
                if src_ratio > dst_ratio:
                    new_h = VIDEO_HEIGHT
                    new_w = int(new_h * src_ratio)
                else:
                    new_w = VIDEO_WIDTH
                    new_h = int(new_w / src_ratio)
                resized = rgb.resize((new_w, new_h), Image.Resampling.LANCZOS)
                left = (new_w - VIDEO_WIDTH) // 2
                top = (new_h - VIDEO_HEIGHT) // 2
                cropped = resized.crop((left, top, left + VIDEO_WIDTH, top + VIDEO_HEIGHT))
                cropped.save(dest, format="PNG")
                return
        except Exception:
            pass

    _render_slate_png(dest, title, desc)


def compile_scene_to_mp4(scene: Scene) -> bytes:
    """
    Compile a Scene's shots (with Ken Burns motion) and dialogue MP3s into an MP4 video.
    Returns raw MP4 bytes.
    """
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    shots = sorted(scene.shots, key=lambda s: s.shot_number)
    dialogues = sorted(scene.dialogue_entries, key=lambda d: d.line_order)

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        shot_inputs: list[tuple[Path, float]] = []

        if not shots:
            slate_path = tmp_dir / "shot_0.png"
            _render_slate_png(slate_path, scene.title, scene.action or "")
            shot_inputs.append((slate_path, 4.0))
        else:
            for idx, sh in enumerate(shots):
                # Look for local rendered image
                img_path: Path | None = None
                for ext in ("jpg", "jpeg", "png", "webp"):
                    candidate = STORAGE_ROOT / "renders" / "shots" / f"{sh.id}.{ext}"
                    if candidate.is_file():
                        img_path = candidate
                        break

                dest_png = tmp_dir / f"shot_{idx}.png"
                _prepare_shot_png(
                    img_path,
                    dest_png,
                    f"Shot {sh.shot_number}: {sh.shot_type}",
                    sh.visual_description or scene.action or scene.title,
                )
                duration = float(sh.duration_seconds or 4.0)
                shot_inputs.append((dest_png, max(1.5, min(duration, 20.0))))

        # Collect existing dialogue MP3 files
        audio_files: list[Path] = []
        for d in dialogues:
            mp3 = STORAGE_ROOT / "audio" / "dialogue" / f"{d.id}.mp3"
            if mp3.is_file():
                audio_files.append(mp3)

        cmd: list[str] = [ffmpeg_exe, "-y"]
        filter_parts: list[str] = []
        concat_streams: list[str] = []

        for idx, (png_path, dur) in enumerate(shot_inputs):
            cmd.extend(["-loop", "1", "-t", f"{dur:.2f}", "-i", str(png_path)])
            frames = int(dur * FPS)
            # Gentle Ken Burns zoom-in
            direction = "1.0+0.0012*on" if idx % 2 == 0 else "1.08-0.0010*on"
            filter_parts.append(
                f"[{idx}:v]scale=1600:900,zoompan=z='{direction}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={VIDEO_WIDTH}x{VIDEO_HEIGHT}:fps={FPS},setsar=1[v{idx}]"
            )
            concat_streams.append(f"[v{idx}]")

        n_shots = len(shot_inputs)
        filter_parts.append(
            f"{''.join(concat_streams)}concat=n={n_shots}:v=1:a=0[vout]"
        )

        total_video_duration = sum(d for _, d in shot_inputs)

        if audio_files:
            concat_list = tmp_dir / "audio_list.txt"
            concat_list.write_text(
                "\n".join(f"file '{p.as_posix()}'" for p in audio_files),
                encoding="utf-8",
            )
            audio_idx = n_shots
            cmd.extend(["-f", "concat", "-safe", "0", "-i", str(concat_list)])
            filter_parts.append(
                f"[{audio_idx}:a]apad=whole_dur={total_video_duration:.2f}[aout]"
            )
        else:
            audio_idx = n_shots
            cmd.extend(["-f", "lavfi", "-t", f"{total_video_duration:.2f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"])
            filter_parts.append(f"[{audio_idx}:a]anull[aout]")

        out_mp4 = tmp_dir / "scene_render.mp4"
        cmd.extend(
            [
                "-filter_complex",
                ";".join(filter_parts),
                "-map",
                "[vout]",
                "-map",
                "[aout]",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                "-shortest",
                "-movflags",
                "+faststart",
                str(out_mp4),
            ]
        )

        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not out_mp4.is_file():
            raise RuntimeError(f"FFmpeg compilation failed: {proc.stderr[-500:]}")

        return out_mp4.read_bytes()


def compile_episode_to_mp4(scenes: list[Scene]) -> bytes:
    """
    Assemble an ordered list of Scenes into a single Episode MP4 video.
    Reuses already-compiled scene MP4s on disk when present, or compiles missing scenes.
    """
    ordered = sorted(scenes, key=lambda s: s.scene_number)
    if not ordered:
        raise ValueError("Cannot compile an episode with no scenes.")

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        segment_paths: list[Path] = []

        for idx, sc in enumerate(ordered):
            existing = STORAGE_ROOT / "renders" / "scenes" / f"{sc.id}.mp4"
            if existing.is_file() and existing.stat().st_size > 0:
                segment_paths.append(existing)
            else:
                seg_bytes = compile_scene_to_mp4(sc)
                seg_path = tmp_dir / f"scene_{idx}.mp4"
                seg_path.write_bytes(seg_bytes)
                segment_paths.append(seg_path)

        if len(segment_paths) == 1:
            return segment_paths[0].read_bytes()

        concat_txt = tmp_dir / "episode_concat.txt"
        concat_txt.write_text(
            "\n".join(f"file '{p.as_posix()}'" for p in segment_paths),
            encoding="utf-8",
        )
        out_mp4 = tmp_dir / "episode_render.mp4"
        cmd = [
            ffmpeg_exe,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_txt),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            str(out_mp4),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not out_mp4.is_file():
            raise RuntimeError(f"Episode FFmpeg assembly failed: {proc.stderr[-500:]}")

        return out_mp4.read_bytes()
