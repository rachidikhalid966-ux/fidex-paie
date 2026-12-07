import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured =
  supabaseUrl.startsWith("https://") &&
  !supabaseUrl.includes("ضع-هنا") &&
  supabaseAnonKey.length > 20;

export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : "https://placeholder.supabase.co",
  isSupabaseConfigured ? supabaseAnonKey : "placeholder-key"
);

export type ThemeId =
  | "premium-financial"
  | "modern-enterprise"
  | "contemporary-fintech"
  | "minimal-accounting";

export interface UserProfile {
  id: string;
  workspace_id: string;
  full_name: string;
  email: string;
  role: "admin" | "gestionnaire" | "validateur" | "lecture";
  preferred_theme: ThemeId;
  workspaces?: {
    id: string;
    name: string;
    ice: string | null;
  };
}
