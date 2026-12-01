export type ProductionType =
  | "film"
  | "series"
  | "short_film"
  | "documentary"
  | "other";

export type ProductionStatus =
  | "planning"
  | "pre_production"
  | "in_production"
  | "post_production"
  | "completed"
  | "archived";

export type EpisodeStatus =
  | "draft"
  | "scripting"
  | "storyboarding"
  | "generation"
  | "assembly"
  | "audio_mixing"
  | "final_review"
  | "completed";

export interface Episode {
  id: string;
  production_id: string;
  season_id?: string | null;
  episode_number: number;
  title: string;
  synopsis: string | null;
  script_summary: string | null;
  status: EpisodeStatus;
  created_by_id: string;
  created_at: string;
  updated_at: string;
}

export interface Production {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  production_type: ProductionType;
  status: ProductionStatus;
  cover_media_id: string | null;
  created_by_id: string;
  created_at: string;
  updated_at: string;
  episodes: Episode[];
}

export interface ProductionCreatePayload {
  title: string;
  slug?: string;
  description?: string;
  production_type: ProductionType;
  status?: ProductionStatus;
}

export interface EpisodeCreatePayload {
  title: string;
  episode_number?: number;
  synopsis?: string;
  script_summary?: string;
  status?: EpisodeStatus;
}
