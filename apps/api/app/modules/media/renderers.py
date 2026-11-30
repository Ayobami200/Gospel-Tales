import html
import io
import urllib.parse

import edge_tts
import httpx

VOICE_POOL = [
    "en-US-AndrewNeural",
    "en-US-BrianNeural",
    "en-US-ChristopherNeural",
    "en-US-EricNeural",
    "en-US-AriaNeural",
    "en-US-JennyNeural",
]


def pick_voice_for_speaker(speaker: str | None) -> str:
    """Deterministically select a neural voice for a character name."""
    if not speaker:
        return "en-US-AndrewNeural"
    s = speaker.strip().lower()
    if any(w in s for w in ["goliath", "king", "saul", "pharaoh", "narrator"]):
        return "en-US-BrianNeural"
    if any(w in s for w in ["david", "joseph", "samuel"]):
        return "en-US-AndrewNeural"
    if any(w in s for w in ["esther", "ruth", "mary", "sarah", "miriam"]):
        return "en-US-AriaNeural"
    idx = sum(ord(ch) for ch in s) % len(VOICE_POOL)
    return VOICE_POOL[idx]


def _build_fallback_storyboard_svg(prompt: str) -> bytes:
    """Generate a clean 16:9 studio slate SVG if remote image endpoint is unavailable."""
    safe_prompt = html.escape(prompt[:220] + ("..." if len(prompt) > 220 else ""))
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="576" viewBox="0 0 1024 576">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#121215"/>
      <stop offset="60%" stop-color="#1c1610"/>
      <stop offset="100%" stop-color="#09090b"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="35%" r="55%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="576" fill="url(#bg)"/>
  <rect width="1024" height="576" fill="url(#glow)"/>
  <rect x="28" y="28" width="968" height="520" rx="16" fill="none" stroke="#f59e0b" stroke-opacity="0.25" stroke-width="2"/>
  <text x="60" y="84" fill="#f59e0b" font-family="system-ui, sans-serif" font-size="18" font-weight="700" letter-spacing="3">GOSPELTALES STUDIO · STORYBOARD SLATE</text>
  <foreignObject x="60" y="130" width="904" height="360">
    <div xmlns="http://www.w3.org/1999/xhtml" style="color:#e4e4e7;font-family:system-ui,sans-serif;font-size:22px;line-height:1.5;">
      {safe_prompt}
    </div>
  </foreignObject>
  <text x="60" y="518" fill="#a1a1aa" font-family="monospace" font-size="14">LOCAL STUDIO FALLBACK FRAME (16:9)</text>
</svg>"""
    return svg.encode("utf-8")


async def render_storyboard_image(
    prompt: str, width: int = 1024, height: int = 576
) -> tuple[bytes, str, str, str]:
    """
    Render a storyboard frame using Pollinations AI (no key required),
    falling back to a local SVG slate if Pollinations is unreachable.
    Returns (bytes, mime_type, extension, provider_label).
    """
    encoded = urllib.parse.quote(prompt[:900], safe="")
    url = f"https://image.pollinations.ai/prompt/{encoded}?width={width}&height={height}&nologo=true&model=flux"

    try:
        async with httpx.AsyncClient(timeout=45.0, follow_redirects=True) as client:
            resp = await client.get(url)
            content_type = resp.headers.get("content-type", "")
            if (
                resp.status_code == 200
                and content_type.startswith("image/")
                and len(resp.content) > 1500
            ):
                ext = "png" if "png" in content_type else "jpg"
                return resp.content, content_type.split(";")[0], ext, "pollinations-flux"
    except Exception:
        pass

    return (
        _build_fallback_storyboard_svg(prompt),
        "image/svg+xml",
        "svg",
        "studio-slate-fallback",
    )


async def synthesize_dialogue_audio(
    text: str,
    speaker: str | None = None,
    voice_override: str | None = None,
) -> tuple[bytes, str, str]:
    """
    Synthesize spoken MP3 audio using Microsoft Edge Neural TTS (edge-tts).
    Uses voice_override (from VoiceProfile.provider_voice_id) when set.
    Returns (mp3_bytes, mime_type, provider_label).
    """
    voice = voice_override or pick_voice_for_speaker(speaker)
    communicate = edge_tts.Communicate(text, voice)
    buffer = io.BytesIO()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            buffer.write(chunk["data"])
    return buffer.getvalue(), "audio/mpeg", f"edge-tts:{voice}"
