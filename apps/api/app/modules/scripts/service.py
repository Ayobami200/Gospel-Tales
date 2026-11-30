import uuid
from collections.abc import Sequence

from fastapi import HTTPException, status

from app.models.enums import SceneStatus
from app.models.script import DialogueEntry, Scene
from app.modules.scripts.parser import parse_fountain_screenplay
from app.modules.scripts.repository import ScriptRepository
from app.modules.scripts.schemas import (
    SceneCreate,
    SceneUpdate,
    ScriptParseRequest,
    ScriptParseResponse,
)


class ScriptService:
    """Business logic for screenplay ingestion, breakdown, and scene updates."""

    def __init__(self, repository: ScriptRepository) -> None:
        self.repository = repository

    async def parse_script_text(self, payload: ScriptParseRequest) -> ScriptParseResponse:
        """Parse raw script into structured scene and dialogue breakdown."""
        return parse_fountain_screenplay(payload.script_text)

    async def apply_breakdown_to_episode(
        self, episode_id: uuid.UUID, script_text: str
    ) -> list[Scene]:
        """
        Parse script and save all structured scenes and dialogues into the episode.
        """
        episode = await self.repository.get_episode(episode_id)
        if not episode:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Episode not found",
            )

        parsed = parse_fountain_screenplay(script_text)
        new_scenes: list[Scene] = []

        for p_scene in parsed.scenes:
            scene = Scene(
                episode_id=episode_id,
                scene_number=p_scene.scene_number,
                title=p_scene.heading,
                action=p_scene.action or None,
                emotional_tone=p_scene.emotional_tone,
                status=SceneStatus.DRAFT,
            )
            # Add dialogue entries
            for i, diag in enumerate(p_scene.dialogues, start=1):
                scene.dialogue_entries.append(
                    DialogueEntry(
                        line_order=i,
                        speaker_label=diag.speaker,
                        text=diag.text,
                        delivery_notes=diag.parenthetical,
                    )
                )
            new_scenes.append(scene)

        # Update episode script summary
        episode.script_summary = (
            f"Parsed {parsed.total_scenes} scenes with characters: {', '.join(parsed.detected_characters)}"
        )

        return await self.repository.replace_episode_scenes(episode_id, new_scenes)

    async def list_scenes(self, episode_id: uuid.UUID) -> Sequence[Scene]:
        """List scenes for an episode."""
        return await self.repository.list_scenes_for_episode(episode_id)

    async def get_scene(self, scene_id: uuid.UUID) -> Scene:
        """Retrieve a specific scene."""
        scene = await self.repository.get_scene(scene_id)
        if not scene:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scene not found",
            )
        return scene

    async def update_scene(self, scene_id: uuid.UUID, payload: SceneUpdate) -> Scene:
        """Update scene instructions and metadata."""
        scene = await self.get_scene(scene_id)

        if payload.title is not None:
            scene.title = payload.title
        if payload.scene_number is not None:
            scene.scene_number = payload.scene_number
        if "environment_id" in payload.model_fields_set:
            scene.environment_id = payload.environment_id
        if payload.description is not None:
            scene.description = payload.description
        if payload.action is not None:
            scene.action = payload.action
        if payload.emotional_tone is not None:
            scene.emotional_tone = payload.emotional_tone
        if payload.camera_instructions is not None:
            scene.camera_instructions = payload.camera_instructions
        if payload.lighting_instructions is not None:
            scene.lighting_instructions = payload.lighting_instructions
        if payload.audio_instructions is not None:
            scene.audio_instructions = payload.audio_instructions
        if payload.generation_notes is not None:
            scene.generation_notes = payload.generation_notes
        if payload.status is not None:
            scene.status = payload.status
        if payload.character_ids is not None:
            await self.repository.set_scene_characters(scene.id, payload.character_ids)

        return await self.repository.update_scene(scene)

    async def delete_scene(self, scene_id: uuid.UUID) -> None:
        """Delete a scene."""
        await self.get_scene(scene_id)
        await self.repository.delete_scene(scene_id)
