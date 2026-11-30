import { createClient } from "@supabase/supabase-js";
const url = Deno.env.get("SUPABASE_URL")!;
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SERVICE_ROLE_KEY")!;
export const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
