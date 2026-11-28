export interface VoiceProfile {
  id: string;
  name: string;
  provider: string;
  provider_voice_id?: string | null;
  tone_description?: string | null;
  language: string;
}

export interface Character {
  id: string;
  name: string;
  description?: string | null;
  biography?: string | null;
  personality?: string | null;
  age_description?: string | null;
  physical_appearance?: string | null;
  default_voice_profile_id?: string | null;
  default_voice_profile?: VoiceProfile | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface CharacterCreatePayload {
  name: string;
  description?: string;
  biography?: string;
  personality?: string;
  age_description?: string;
  physical_appearance?: string;
  default_voice_profile_id?: string;
}
