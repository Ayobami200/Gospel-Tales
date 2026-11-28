import re
from app.modules.scripts.schemas import ParsedDialogue, ParsedScene, ScriptParseResponse

SCENE_HEADING_REGEX = re.compile(
    r"^(INT\.|EXT\.|INT/EXT\.|EXT/INT\.|I/E\.)\s+(.+)$",
    re.IGNORECASE,
)
CHARACTER_CUE_REGEX = re.compile(r"^([A-Z0-9\s\.\-\'\(\)]+)(\s*\(.*?\))?$")
PARENTHETICAL_REGEX = re.compile(r"^\((.*?)\)$")


def parse_fountain_screenplay(script_text: str) -> ScriptParseResponse:
    """
    Parse a standard Fountain or industry screenplay text into scenes,
    actions, characters, and dialogue lines.
    """
    lines = [l.strip() for l in script_text.splitlines()]
    scenes: list[ParsedScene] = []
    all_characters: set[str] = set()

    current_scene: ParsedScene | None = None
    current_action_lines: list[str] = []
    current_speaker: str | None = None
    current_parenthetical: str | None = None
    current_dialogue_lines: list[str] = []

    def commit_dialogue():
        nonlocal current_speaker, current_parenthetical, current_dialogue_lines
        if current_scene and current_speaker and current_dialogue_lines:
            dialogue_text = " ".join(current_dialogue_lines).strip()
            current_scene.dialogues.append(
                ParsedDialogue(
                    speaker=current_speaker,
                    text=dialogue_text,
                    parenthetical=current_parenthetical,
                )
            )
            if current_speaker not in current_scene.characters_detected:
                current_scene.characters_detected.append(current_speaker)
            all_characters.add(current_speaker)
        current_speaker = None
        current_parenthetical = None
        current_dialogue_lines = []

    def commit_action():
        nonlocal current_action_lines
        if current_scene and current_action_lines:
            action_text = " ".join(current_action_lines).strip()
            if current_scene.action:
                current_scene.action += f"\n\n{action_text}"
            else:
                current_scene.action = action_text
        current_action_lines = []

    def commit_scene():
        nonlocal current_scene
        commit_dialogue()
        commit_action()
        if current_scene:
            # Estimate emotional tone based on keyword heuristics
            text_corpus = f"{current_scene.heading} {current_scene.action} {' '.join(d.text for d in current_scene.dialogues)}".lower()
            if any(w in text_corpus for w in ["battle", "shout", "fight", "sword", "roar", "fury", "strike"]):
                current_scene.emotional_tone = "Tense / Action"
            elif any(w in text_corpus for w in ["cry", "weep", "grief", "sorrow", "mourn", "alone"]):
                current_scene.emotional_tone = "Melancholy / Somber"
            elif any(w in text_corpus for w in ["pray", "glory", "holy", "rejoice", "faith", "worship", "light"]):
                current_scene.emotional_tone = "Inspirational / Reverent"
            elif any(w in text_corpus for w in ["whisper", "shadow", "fear", "dread", "darkness"]):
                current_scene.emotional_tone = "Mysterious / Suspense"
            else:
                current_scene.emotional_tone = "Dramatic / Narrative"

            scenes.append(current_scene)
        current_scene = None

    scene_counter = 1

    for line in lines:
        if not line:
            commit_dialogue()
            commit_action()
            continue

        # Check for Scene Heading (INT., EXT., etc.)
        match_heading = SCENE_HEADING_REGEX.match(line)
        if match_heading or (line.startswith(".") and len(line) > 2 and line[1].isupper()):
            commit_scene()
            heading_text = line.lstrip(".").strip().upper()
            current_scene = ParsedScene(
                scene_number=scene_counter,
                heading=heading_text,
            )
            scene_counter += 1
            continue

        # If no heading has been encountered yet, initialize Scene 1
        if current_scene is None:
            current_scene = ParsedScene(
                scene_number=scene_counter,
                heading="SCENE 1 - OPENING",
            )
            scene_counter += 1

        # Check Parenthetical (e.g. (whispering))
        parenthetical_match = PARENTHETICAL_REGEX.match(line)
        if parenthetical_match and current_speaker:
            current_parenthetical = parenthetical_match.group(1).strip()
            continue

        # Check Character Cue (ALL CAPS line of reasonable length)
        is_all_caps = line.isupper() and len(line) <= 40 and not line.endswith(".")
        if is_all_caps and not line.startswith("INT") and not line.startswith("EXT"):
            commit_dialogue()
            commit_action()
            # Strip extensions like (V.O.) or (O.S.)
            clean_speaker = re.sub(r"\s*\(.*?\)", "", line).strip()
            current_speaker = clean_speaker
            continue

        # Spoken Dialogue (follows a character cue)
        if current_speaker:
            current_dialogue_lines.append(line)
            continue

        # Otherwise Action / Description line
        current_action_lines.append(line)

    commit_scene()

    return ScriptParseResponse(
        total_scenes=len(scenes),
        scenes=scenes,
        detected_characters=sorted(list(all_characters)),
    )
