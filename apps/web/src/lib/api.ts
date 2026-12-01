import { createClient } from "./supabase/client";
import type { User, UserSyncPayload } from "@/types/auth";
import type {
  Episode,
  EpisodeCreatePayload,
  Production,
  ProductionCreatePayload,
} from "@/types/production";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

interface RequestOptions extends RequestInit {
  token?: string;
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { token, headers, ...rest } = options;

  let authToken = token;
  if (!authToken && typeof window !== "undefined") {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    authToken = session?.access_token;
  }

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...headers,
    },
  });

  if (!res.ok) {
    let errorMessage = "An error occurred with the API request";
    try {
      const errorData = await res.json();
      if (Array.isArray(errorData.detail)) {
        errorMessage = errorData.detail
          .map((item: { msg?: string }) => item.msg || JSON.stringify(item))
          .join("; ");
      } else {
        errorMessage = errorData.detail || errorData.message || errorMessage;
      }
    } catch {
      errorMessage = `${res.status} ${res.statusText}`;
    }
    throw new Error(errorMessage);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export const authApi = {
  syncUser: (payload: UserSyncPayload, token?: string) =>
    apiClient<User>("/auth/sync", {
      method: "POST",
      body: JSON.stringify(payload),
      token,
    }),

  getCurrentUser: (token?: string) =>
    apiClient<User>("/users/me", {
      method: "GET",
      token,
    }),

  listTeamMembers: (token?: string) =>
    apiClient<User[]>("/users", {
      method: "GET",
      token,
    }),
};

export const productionApi = {
  listProductions: (token?: string) =>
    apiClient<Production[]>("/productions", {
      method: "GET",
      token,
    }),

  getProduction: (id: string, token?: string) =>
    apiClient<Production>(`/productions/${id}`, {
      method: "GET",
      token,
    }),

  createProduction: (payload: ProductionCreatePayload, token?: string) =>
    apiClient<Production>("/productions", {
      method: "POST",
      body: JSON.stringify(payload),
      token,
    }),

  updateProduction: (
    id: string,
    payload: Partial<ProductionCreatePayload>,
    token?: string
  ) =>
    apiClient<Production>(`/productions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }),

  deleteProduction: (id: string, token?: string) =>
    apiClient<void>(`/productions/${id}`, {
      method: "DELETE",
      token,
    }),

  listEpisodes: (productionId: string, token?: string) =>
    apiClient<Episode[]>(`/productions/${productionId}/episodes`, {
      method: "GET",
      token,
    }),

  createEpisode: (
    productionId: string,
    payload: EpisodeCreatePayload,
    token?: string
  ) =>
    apiClient<Episode>(`/productions/${productionId}/episodes`, {
      method: "POST",
      body: JSON.stringify({ ...payload, production_id: productionId }),
      token,
    }),

  listCast: (productionId: string, token?: string) =>
    apiClient<
      Array<{
        id: string;
        production_id: string;
        character_id: string;
        character_name: string;
        physical_appearance?: string | null;
        primary_reference_url?: string | null;
        default_voice_profile_id?: string | null;
        role_in_production?: string | null;
        voice_profile_override_id?: string | null;
        notes?: string | null;
      }>
    >(`/productions/${productionId}/cast`, {
      method: "GET",
      token,
    }),

  upsertCast: (
    productionId: string,
    payload: {
      character_id: string;
      role_in_production?: string | null;
      voice_profile_override_id?: string | null;
      notes?: string | null;
    },
    token?: string
  ) =>
    apiClient<{
      id: string;
      production_id: string;
      character_id: string;
      character_name: string;
      physical_appearance?: string | null;
      primary_reference_url?: string | null;
      default_voice_profile_id?: string | null;
      role_in_production?: string | null;
      voice_profile_override_id?: string | null;
      notes?: string | null;
    }>(`/productions/${productionId}/cast`, {
      method: "PUT",
      body: JSON.stringify(payload),
      token,
    }),

  removeCast: (productionId: string, characterId: string, token?: string) =>
    apiClient<void>(`/productions/${productionId}/cast/${characterId}`, {
      method: "DELETE",
      token,
    }),
};

export const scriptApi = {
  parseScript: (scriptText: string, token?: string) =>
    apiClient<import("@/types/script").ScriptParseResponse>("/scripts/parse", {
      method: "POST",
      body: JSON.stringify({ script_text: scriptText }),
      token,
    }),

  applyBreakdown: (episodeId: string, scriptText: string, token?: string) =>
    apiClient<import("@/types/script").Scene[]>(
      `/scripts/episodes/${episodeId}/breakdown`,
      {
        method: "POST",
        body: JSON.stringify({ script_text: scriptText }),
        token,
      }
    ),

  listScenes: (episodeId: string, token?: string) =>
    apiClient<import("@/types/script").Scene[]>(
      `/scripts/episodes/${episodeId}/scenes`,
      {
        method: "GET",
        token,
      }
    ),

  updateScene: (
    sceneId: string,
    payload: Partial<import("@/types/script").Scene>,
    token?: string
  ) =>
    apiClient<import("@/types/script").Scene>(`/scripts/scenes/${sceneId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }),
};

export const characterApi = {
  listCharacters: (token?: string) =>
    apiClient<import("@/types/character").Character[]>("/characters", {
      method: "GET",
      token,
    }),

  getCharacter: (id: string, token?: string) =>
    apiClient<import("@/types/character").Character>(`/characters/${id}`, {
      method: "GET",
      token,
    }),

  createCharacter: (
    payload: import("@/types/character").CharacterCreatePayload,
    token?: string
  ) =>
    apiClient<import("@/types/character").Character>("/characters", {
      method: "POST",
      body: JSON.stringify(payload),
      token,
    }),

  updateCharacter: (
    id: string,
    payload: Partial<import("@/types/character").CharacterCreatePayload> & {
      is_archived?: boolean;
    },
    token?: string
  ) =>
    apiClient<import("@/types/character").Character>(`/characters/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }),

  deleteCharacter: (id: string, token?: string) =>
    apiClient<void>(`/characters/${id}`, {
      method: "DELETE",
      token,
    }),

  batchCreateFromScript: (
    names: string[],
    productionId?: string,
    token?: string
  ) =>
    apiClient<import("@/types/character").Character[]>("/characters/batch", {
      method: "POST",
      body: JSON.stringify({ names, production_id: productionId }),
      token,
    }),

  listProductionCharacters: (productionId: string, token?: string) =>
    apiClient<import("@/types/character").Character[]>(
      `/characters/production/${productionId}`,
      {
        method: "GET",
        token,
      }
    ),

  listVoices: (token?: string) =>
    apiClient<import("@/types/character").VoiceProfile[]>(
      "/characters/voices/all",
      {
        method: "GET",
        token,
      }
    ),

  createVoiceProfile: (
    payload: {
      name: string;
      provider: string;
      provider_voice_id?: string | null;
      tone_description?: string | null;
      language?: string;
    },
    token?: string
  ) =>
    apiClient<import("@/types/character").VoiceProfile>("/characters/voices", {
      method: "POST",
      body: JSON.stringify(payload),
      token,
    }),

  uploadReference: async (
    characterId: string,
    file: File,
    referenceType: import("@/types/character").CharacterReferenceType = "face",
    notes?: string
  ): Promise<import("@/types/character").Character> => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const formData = new FormData();
    formData.append("file", file);
    formData.append("reference_type", referenceType);
    if (notes) formData.append("notes", notes);

    const res = await fetch(
      `${API_BASE_URL}/characters/${characterId}/references`,
      {
        method: "POST",
        headers: {
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: formData,
      }
    );
    if (!res.ok) {
      let msg = "Failed to upload reference image";
      try {
        const err = await res.json();
        msg = err.detail || msg;
      } catch {}
      throw new Error(msg);
    }
    return res.json();
  },

  deleteReference: (referenceId: string, token?: string) =>
    apiClient<void>(`/characters/references/${referenceId}`, {
      method: "DELETE",
      token,
    }),
};

export const environmentApi = {
  listEnvironments: (token?: string) =>
    apiClient<import("@/types/environment").Environment[]>("/environments", {
      method: "GET",
      token,
    }),

  getEnvironment: (id: string, token?: string) =>
    apiClient<import("@/types/environment").Environment>(
      `/environments/${id}`,
      {
        method: "GET",
        token,
      }
    ),

  createEnvironment: (
    payload: import("@/types/environment").EnvironmentCreatePayload,
    token?: string
  ) =>
    apiClient<import("@/types/environment").Environment>("/environments", {
      method: "POST",
      body: JSON.stringify(payload),
      token,
    }),

  updateEnvironment: (
    id: string,
    payload: Partial<import("@/types/environment").EnvironmentCreatePayload> & {
      is_archived?: boolean;
    },
    token?: string
  ) =>
    apiClient<import("@/types/environment").Environment>(
      `/environments/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
        token,
      }
    ),

  deleteEnvironment: (id: string, token?: string) =>
    apiClient<void>(`/environments/${id}`, {
      method: "DELETE",
      token,
    }),

  uploadReference: async (
    environmentId: string,
    file: File,
    referenceType: import("@/types/environment").EnvironmentReferenceType = "establishing",
    notes?: string
  ): Promise<import("@/types/environment").Environment> => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const formData = new FormData();
    formData.append("file", file);
    formData.append("reference_type", referenceType);
    if (notes) formData.append("notes", notes);

    const res = await fetch(
      `${API_BASE_URL}/environments/${environmentId}/references`,
      {
        method: "POST",
        headers: {
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: formData,
      }
    );
    if (!res.ok) {
      let msg = "Failed to upload reference image";
      try {
        const err = await res.json();
        msg = err.detail || msg;
      } catch {}
      throw new Error(msg);
    }
    return res.json();
  },

  deleteReference: (referenceId: string, token?: string) =>
    apiClient<void>(`/environments/references/${referenceId}`, {
      method: "DELETE",
      token,
    }),
};

export const storyboardApi = {
  listEpisodeShots: (episodeId: string, token?: string) =>
    apiClient<import("@/types/script").Shot[]>(
      `/storyboards/episodes/${episodeId}/shots`,
      {
        method: "GET",
        token,
      }
    ),

  autoGenerateSceneShots: (sceneId: string, token?: string) =>
    apiClient<import("@/types/script").Shot[]>(
      `/storyboards/scenes/${sceneId}/auto-generate`,
      {
        method: "POST",
        token,
      }
    ),

  createShot: (
    sceneId: string,
    payload: import("@/types/script").ShotCreatePayload,
    token?: string
  ) =>
    apiClient<import("@/types/script").Shot>(
      `/storyboards/scenes/${sceneId}/shots`,
      {
        method: "POST",
        body: JSON.stringify(payload),
        token,
      }
    ),

  updateShot: (
    shotId: string,
    payload: Partial<import("@/types/script").ShotCreatePayload>,
    token?: string
  ) =>
    apiClient<import("@/types/script").Shot>(`/storyboards/shots/${shotId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }),

  deleteShot: (shotId: string, token?: string) =>
    apiClient<void>(`/storyboards/shots/${shotId}`, {
      method: "DELETE",
      token,
    }),
};

export const mediaApi = {
  renderShotFrame: (shotId: string, token?: string) =>
    apiClient<import("@/types/script").Shot>(`/media/shots/${shotId}/render`, {
      method: "POST",
      token,
    }),

  generateDialogueVoiceover: (dialogueId: string, token?: string) =>
    apiClient<import("@/types/script").DialogueEntry>(
      `/media/dialogue/${dialogueId}/voiceover`,
      {
        method: "POST",
        token,
      }
    ),

  compileSceneVideo: (sceneId: string, token?: string) =>
    apiClient<import("@/types/script").Scene>(
      `/media/scenes/${sceneId}/compile-video`,
      {
        method: "POST",
        token,
      }
    ),

  compileSceneVideoAsync: (sceneId: string, provider?: string, token?: string) => {
    const query = provider ? `?provider=${encodeURIComponent(provider)}` : "";
    return apiClient<{
      id: string;
      status: string;
      scene_id: string | null;
      output_url: string | null;
      error_message: string | null;
    }>(`/media/scenes/${sceneId}/compile-video-async${query}`, {
      method: "POST",
      token,
    });
  },

  getJob: (jobId: string, token?: string) =>
    apiClient<{
      id: string;
      status: string;
      scene_id: string | null;
      output_url: string | null;
      error_message: string | null;
    }>(`/media/jobs/${jobId}`, {
      method: "GET",
      token,
    }),

  compileEpisodeVideo: (episodeId: string, token?: string) =>
    apiClient<{
      episode_id: string;
      rendered_video_url: string;
      scene_count: number;
    }>(`/media/episodes/${episodeId}/compile-video`, {
      method: "POST",
      token,
    }),

  getStorageStatus: (token?: string) =>
    apiClient<{
      storage_backend: string;
      public_media_base_url: string;
      s3_endpoint_url: string;
      s3_bucket_name: string;
      s3_region: string;
      s3_configured: boolean;
      video_provider: string;
      max_daily_renders_per_user: number;
      local_root: string;
      total_files: number;
      total_bytes: number;
      categories: {
        references: number;
        renders: number;
        audio: number;
        other: number;
      };
    }>("/media/storage/status", {
      method: "GET",
      token,
    }),

  updateStorageConfig: (
    payload: {
      storage_backend?: string;
      public_media_base_url?: string;
      s3_endpoint_url?: string;
      s3_bucket_name?: string;
      s3_region?: string;
      video_provider?: string;
    },
    token?: string
  ) =>
    apiClient<{
      storage_backend: string;
      public_media_base_url: string;
      s3_endpoint_url: string;
      s3_bucket_name: string;
      s3_region: string;
      s3_configured: boolean;
      video_provider: string;
      max_daily_renders_per_user: number;
      local_root: string;
      total_files: number;
      total_bytes: number;
      categories: {
        references: number;
        renders: number;
        audio: number;
        other: number;
      };
    }>("/media/storage/config", {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }),
};
