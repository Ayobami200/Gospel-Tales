export type RoleKey =
  | "super_admin"
  | "production_manager"
  | "scriptwriter"
  | "creative_director"
  | "ai_operator"
  | "editor"
  | "reviewer";

export interface Role {
  id: string;
  key: RoleKey;
  name: string;
  description: string | null;
}

export interface User {
  id: string;
  supabase_user_id: string;
  email: string;
  full_name: string;
  avatar_key: string | null;
  is_active: boolean;
  role: Role;
  created_at: string;
  updated_at: string;
}

export interface UserSyncPayload {
  email: string;
  full_name: string;
  avatar_key?: string | null;
}
