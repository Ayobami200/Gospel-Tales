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
      errorMessage = errorData.detail || errorData.message || errorMessage;
    } catch {
      errorMessage = `${res.status} ${res.statusText}`;
    }
    throw new Error(errorMessage);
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
      body: JSON.stringify(payload),
      token,
    }),
};
