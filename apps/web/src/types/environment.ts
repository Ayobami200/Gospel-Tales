export interface Environment {
  id: string;
  name: string;
  description?: string | null;
  visual_characteristics?: string | null;
  lighting_info?: string | null;
  time_period?: string | null;
  is_archived: boolean;
  created_by_id: string;
  created_at: string;
  updated_at: string;
}

export interface EnvironmentCreatePayload {
  name: string;
  description?: string;
  visual_characteristics?: string;
  lighting_info?: string;
  time_period?: string;
}
