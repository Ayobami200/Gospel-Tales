import uuid
from collections.abc import Sequence

from fastapi import HTTPException, status

from app.models.character import Character
from app.models.script import Scene, Shot
from app.modules.storyboards.repository import StoryboardRepository
from app.modules.storyboards.schemas import ShotCreate, ShotUpdate


def compose_shot_prompt(
    scene: Scene,
    characters: Sequence[Character],
    shot_type: str,
    camera_angle: str | None,
    camera_movement: str | None,
    visual_description: str | None,
) -> str:
    """Compile a cohesive AI generation prompt from Shot, Scene, Environment, and Cast."""
    parts: list[str] = []

    framing = [shot_type]
    if camera_angle:
        framing.append(camera_angle)
    if camera_movement:
        framing.append(f"camera movement: {camera_movement}")
    parts.append(", ".join(framing))

    if visual_description:
        parts.append(visual_description.strip())
    elif scene.action:
        parts.append(scene.action.strip())

    # Inject Character Bible appearance prompts
    char_prompts = [
        f"{c.name}: {c.physical_appearance}"
        for c in characters
        if c.physical_appearance
    ]
    if char_prompts:
        parts.append("Characters — " + "; ".join(char_prompts))

    # Inject Linked Environment details
    if scene.environment:
        env_bits = [scene.environment.name]
        if scene.environment.visual_characteristics:
            env_bits.append(scene.environment.visual_characteristics.strip())
        if scene.environment.lighting_info:
            env_bits.append(f"Lighting: {scene.environment.lighting_info.strip()}")
        parts.append("Setting — " + ". ".join(env_bits))

    if scene.lighting_instructions:
        parts.append(f"Scene Lighting: {scene.lighting_instructions.strip()}")

    if scene.emotional_tone:
        parts.append(f"Mood: {scene.emotional_tone.strip()}")

    parts.append("Stylized 3D animated cinema still, rich volumetric lighting, filmic depth of field")
    return ". ".join(parts)


class StoryboardService:
    """Business logic for storyboard shots and prompt composition."""

    def __init__(self, repository: StoryboardRepository) -> None:
        self.repository = repository

    async def list_scene_shots(self, scene_id: uuid.UUID) -> Sequence[Shot]:
        """List shots for a scene."""
        return await self.repository.list_shots_for_scene(scene_id)

    async def list_episode_shots(self, episode_id: uuid.UUID) -> Sequence[Shot]:
        """List all shots in an episode."""
        return await self.repository.list_shots_for_episode(episode_id)

    async def _load_scene_characters(self, scene: Scene) -> Sequence[Character]:
        speaker_names = list(
            {d.speaker_label for d in scene.dialogue_entries if d.speaker_label}
        )
        return await self.repository.list_characters_by_names(speaker_names)

    async def create_shot(self, scene_id: uuid.UUID, payload: ShotCreate) -> Shot:
        """Create a single shot and auto-compile its prompt if omitted."""
        scene = await self.repository.get_scene_with_context(scene_id)
        if not scene:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scene not found",
            )

        characters = await self._load_scene_characters(scene)
        compiled = payload.compiled_prompt or compose_shot_prompt(
            scene=scene,
            characters=characters,
            shot_type=payload.shot_type,
            camera_angle=payload.camera_angle,
            camera_movement=payload.camera_movement,
            visual_description=payload.visual_description,
        )

        existing_count = len(scene.shots)
        shot_num = (
            payload.shot_number
            if payload.shot_number > existing_count
            else existing_count + 1
        )

        shot = Shot(
            scene_id=scene_id,
            shot_number=shot_num,
            shot_type=payload.shot_type,
            camera_angle=payload.camera_angle,
            camera_movement=payload.camera_movement,
            visual_description=payload.visual_description,
            compiled_prompt=compiled,
            duration_seconds=payload.duration_seconds,
            notes=payload.notes,
        )
        return await self.repository.create_shot(shot)

    async def auto_generate_scene_storyboard(
        self, scene_id: uuid.UUID
    ) -> list[Shot]:
        """Generate an initial 3-shot storyboard sequence from a scene's breakdown."""
        scene = await self.repository.get_scene_with_context(scene_id)
        if not scene:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scene not found",
            )

        characters = await self._load_scene_characters(scene)
        first_speaker = (
            scene.dialogue_entries[0].speaker_label
            if scene.dialogue_entries
            else "Lead character"
        )
        first_line = (
            scene.dialogue_entries[0].text[:120]
            if scene.dialogue_entries
            else ""
        )

        templates = [
            {
                "shot_number": 1,
                "shot_type": "Wide Establishing",
                "camera_angle": "High / Crane",
                "camera_movement": "Slow Push-In",
                "visual_description": scene.action
                or f"Establishing view of {scene.title}.",
                "duration_seconds": 5.0,
                "notes": scene.camera_instructions or "Sets geography and atmosphere.",
            },
            {
                "shot_number": 2,
                "shot_type": "Medium Shot",
                "camera_angle": "Eye Level",
                "camera_movement": "Subtle Tracking",
                "visual_description": f"{first_speaker} in focus during the main action beat."
                + (f' Delivering: "{first_line}"' if first_line else ""),
                "duration_seconds": 4.5,
                "notes": "Primary dialogue & performance beat.",
            },
            {
                "shot_number": 3,
                "shot_type": "Close-Up",
                "camera_angle": "Low Angle",
                "camera_movement": "Static",
                "visual_description": f"Intimate emotional close-up capturing {first_speaker}'s resolve and expression.",
                "duration_seconds": 3.5,
                "notes": "Emotional punctuation before cut.",
            },
        ]

        shots: list[Shot] = []
        for tpl in templates:
            compiled = compose_shot_prompt(
                scene=scene,
                characters=characters,
                shot_type=tpl["shot_type"],  # type: ignore[arg-type]
                camera_angle=tpl["camera_angle"],  # type: ignore[arg-type]
                camera_movement=tpl["camera_movement"],  # type: ignore[arg-type]
                visual_description=tpl["visual_description"],  # type: ignore[arg-type]
            )
            shots.append(
                Shot(
                    scene_id=scene_id,
                    shot_number=tpl["shot_number"],
                    shot_type=tpl["shot_type"],
                    camera_angle=tpl["camera_angle"],
                    camera_movement=tpl["camera_movement"],
                    visual_description=tpl["visual_description"],
                    compiled_prompt=compiled,
                    duration_seconds=tpl["duration_seconds"],
                    notes=tpl["notes"],
                )
            )

        return await self.repository.replace_scene_shots(scene_id, shots)

    async def update_shot(self, shot_id: uuid.UUID, payload: ShotUpdate) -> Shot:
        """Update a shot's framing, description, or prompt."""
        shot = await self.repository.get_shot(shot_id)
        if not shot:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Shot not found",
            )

        if payload.shot_number is not None:
            shot.shot_number = payload.shot_number
        if payload.shot_type is not None:
            shot.shot_type = payload.shot_type
        if payload.camera_angle is not None:
            shot.camera_angle = payload.camera_angle
        if payload.camera_movement is not None:
            shot.camera_movement = payload.camera_movement
        if payload.visual_description is not None:
            shot.visual_description = payload.visual_description
        if payload.compiled_prompt is not None:
            shot.compiled_prompt = payload.compiled_prompt
        if payload.duration_seconds is not None:
            shot.duration_seconds = payload.duration_seconds
        if payload.notes is not None:
            shot.notes = payload.notes

        return await self.repository.update_shot(shot)

    async def delete_shot(self, shot_id: uuid.UUID) -> None:
        """Delete a shot."""
        deleted = await self.repository.delete_shot(shot_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Shot not found",
            )
