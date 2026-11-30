export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
export const API_URL = `${SUPABASE_URL}/functions/v1/api`;
export const SITE_URL = (import.meta.env.VITE_SITE_URL as string) ?? window.location.origin;
