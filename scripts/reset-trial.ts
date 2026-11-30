// Restores the shared trial accounts (password, role, name) — run before/while judging if anyone changed them.
// Usage: SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… deno run -A scripts/reset-trial.ts
import { createClient } from "npm:@supabase/supabase-js@2.47.10";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const TRIAL = [["giamkhao.user@example.com", "user", "Giám khảo (Người dùng)"], ["giamkhao.ops@example.com", "analyst", "Giám khảo (Vận hành)"], ["giamkhao.admin@example.com", "admin", "Giám khảo (Quản trị)"]];
const { data } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
for (const [email, role, name] of TRIAL) {
  const u = data.users.find((x) => x.email === email);
  if (!u) { console.log("missing", email, "— run scripts/seed.ts --demo"); continue; }
  await db.auth.admin.updateUserById(u.id, { password: "TinhTao@2026", email_confirm: true });
  await db.from("profiles").update({ role, display_name: name }).eq("id", u.id);
  console.log("reset", email);
}
