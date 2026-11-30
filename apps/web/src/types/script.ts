export interface DialogueEntry {
  id: string;
  scene_id: string;
  character_id?: string | null;
  line_order: number;
  speaker_label: string;
  text: string;
  delivery_notes?: string | null;
  emotion?: string | null;
  audio_media_asset_id?: string | null;
  audio_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Scene {
  id: string;
  episode_id: string;
  scene_number: number;
  title: string;
  environment_id?: string | null;
  description?: string | null;
  action?: string | null;
  emotional_tone?: string | null;
  camera_instructions?: string | null;
  lighting_instructions?: string | null;
  audio_instructions?: string | null;
  generation_notes?: string | null;
  rendered_video_url?: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  dialogue_entries: DialogueEntry[];
  character_ids?: string[];
}

export interface ParsedDialogue {
  speaker: string;
  text: string;
  parenthetical?: string | null;
}

export interface ParsedScene {
  scene_number: number;
  heading: string;
  action: string;
  emotional_tone: string;
  characters_detected: string[];
  dialogues: ParsedDialogue[];
}

export interface ScriptParseResponse {
  total_scenes: number;
  scenes: ParsedScene[];
  detected_characters: string[];
}

export interface Shot {
  id: string;
  scene_id: string;
  shot_number: number;
  shot_type: string;
  camera_angle?: string | null;
  camera_movement?: string | null;
  visual_description?: string | null;
  compiled_prompt?: string | null;
  duration_seconds?: number | null;
  notes?: string | null;
  media_asset_id?: string | null;
  rendered_image_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShotCreatePayload {
  shot_number?: number;
  shot_type: string;
  camera_angle?: string;
  camera_movement?: string;
  visual_description?: string;
  compiled_prompt?: string;
  duration_seconds?: number;
  notes?: string;
}
