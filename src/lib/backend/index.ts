import { createLocalBackend } from "./local";
import { createSupabaseBackend } from "./supabase";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// Sem as variáveis do Supabase (.env no computador ou Environment Variables na Vercel), o app roda em modo demonstração
export const backend = url && key ? createSupabaseBackend(url, key) : createLocalBackend();
export type { Backend, SessionUser } from "./types";
