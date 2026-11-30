from app.modules.scripts.parser import parse_fountain_screenplay


def test_parse_fountain_screenplay_extracts_scenes_cast_and_dialogue() -> None:
    script = """EXT. SEA OF GALILEE - DAWN

Golden mist rises over calm morning water.

DAVID
(quietly)
The storm has passed.

MIRIAM
Look at the horizon.

INT. FISHING BOAT - CONTINUOUS

David steadies the oar.
"""
    parsed = parse_fountain_screenplay(script)
    assert parsed.total_scenes == 2
    assert parsed.scenes[0].heading.startswith("EXT. SEA OF GALILEE")
    assert parsed.scenes[1].heading.startswith("INT. FISHING BOAT")
    assert "DAVID" in parsed.detected_characters
    assert "MIRIAM" in parsed.detected_characters
    assert len(parsed.scenes[0].dialogues) == 2
    assert parsed.scenes[0].dialogues[0].speaker == "DAVID"
    assert parsed.scenes[0].dialogues[0].parenthetical == "quietly"
