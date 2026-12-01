export type EnvironmentReferenceType =
  | "establishing"
  | "interior"
  | "lighting"
  | "prop_detail"
  | "other";

export interface EnvironmentReference {
  id: string;
  environment_id: string;
  media_asset_id: string;
  reference_type: EnvironmentReferenceType;
  is_primary: boolean;
  is_approved: boolean;
  notes?: string | null;
  sort_order: number;
  image_url?: string | null;
  created_at: string;
}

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
  references?: EnvironmentReference[];
}

export interface EnvironmentCreatePayload {
  name: string;
  description?: string;
  visual_characteristics?: string;
  lighting_info?: string;
  time_period?: string;
}
