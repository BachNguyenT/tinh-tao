// E7 Admin + Partner API: US-40…US-43
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../lib/db.ts";
import { audit, body, err, getActor, isTrial, notFound, page, rateLimit, requireRole, sha256, zfail } from "../lib/http.ts";
import { CheckCreate, runCheck, serializeCheck } from "./checks.ts";

export const admin = new Hono();

admin.get("/v1/admin/users", async (c) => {
  await requireRole(c, "admin");
  const pg = page(c);
  const q = (c.req.query("q") ?? "").trim().toLowerCase();
  const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const { data: profs } = await db.from("profiles").select("*");
  let users = (list?.users ?? []).map((u) => {
    const p = profs?.find((x) => x.id === u.id);
    return { id: u.id, email: u.email ?? "", display_name: p?.display_name ?? "", role: p?.role ?? "user", created_at: u.created_at };
  });
  if (q) users = users.filter((u) => u.email.toLowerCase().includes(q) || u.display_name.toLowerCase().includes(q));
  users.sort((x, y) => y.created_at.localeCompare(x.created_at));
  return c.json({ items: users.slice(pg.from, pg.to + 1), pagination: { page: pg.page, page_size: pg.size, total: users.length } });
});

admin.patch("/v1/admin/users/:id", async (c) => {
  const a = await requireRole(c, "admin");
  const p = z.object({ role: z.enum(["user", "analyst", "admin"]) }).safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  const id = c.req.param("id");
  const { data: cur } = await db.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!cur) throw notFound("Không tìm thấy người dùng.");
  const { data: target } = await db.auth.admin.getUserById(id);
  if (isTrial(target?.user?.email)) throw err(409, "trial_account", "Không thể đổi vai trò của tài khoản dùng thử dùng chung.");
  if (cur.role === "admin" && p.data.role !== "admin") {
    const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
    if ((count ?? 0) <= 1) throw err(409, "last_admin", "Phải có ít nhất một quản trị viên.");
  }
  const { data } = await db.from("profiles").update({ role: p.data.role, updated_at: new Date().toISOString() }).eq("id", id).select("*").single();
  const { data: u } = await db.auth.admin.getUserById(id);
  await audit(a.userId, "role_changed", "profile", id, { from: cur.role, to: p.data.role });
  return c.json({ id, email: u?.user?.email ?? "", display_name: data.display_name, role: data.role, created_at: data.created_at });
});

// deno-lint-ignore no-explicit-any
const serKey = (k: any) => ({ id: k.id, name: k.name, prefix: k.prefix, created_at: k.created_at, revoked_at: k.revoked_at, last_used_at: k.last_used_at, usage_count: k.usage_count });
admin.get("/v1/admin/api-keys", async (c) => {
  await requireRole(c, "admin");
  const { data } = await db.from("api_keys").select("*").order("created_at", { ascending: false });
  return c.json((data ?? []).map(serKey));
});
admin.post("/v1/admin/api-keys", async (c) => {
  const a = await requireRole(c, "admin");
  const p = z.object({ name: z.string().trim().min(2, "Tên khoá cần 2–80 ký tự.").max(80) }).safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  const raw = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const secret = `tt_live_${raw}`;
  const { data, error } = await db.from("api_keys").insert({ name: p.data.name, prefix: secret.slice(0, 12), key_hash: await sha256(secret), created_by: a.userId }).select("*").single();
  if (error) throw error;
  await audit(a.userId, "api_key_created", "api_key", data.id, { name: p.data.name });
  return c.json({ ...serKey(data), secret }, 201);
});
admin.delete("/v1/admin/api-keys/:id", async (c) => {
  const a = await requireRole(c, "admin");
  const { data } = await db.from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", c.req.param("id")).is("revoked_at", null).select("id");
  if (!data?.length) throw notFound("Không tìm thấy khoá API.");
  await audit(a.userId, "api_key_revoked", "api_key", data[0].id, {});
  return c.body(null, 204);
});

admin.get("/v1/admin/audit-log", async (c) => {
  await requireRole(c, "admin");
  const pg = page(c, 50);
  let q = db.from("audit_log").select("*", { count: "exact" });
  if (c.req.query("action")) q = q.eq("action", c.req.query("action")!);
  const { data, count } = await q.order("created_at", { ascending: false }).range(pg.from, pg.to);
  const ids = [...new Set((data ?? []).map((d) => d.actor_id).filter(Boolean))];
  const { data: names } = ids.length ? await db.from("profiles").select("id, display_name").in("id", ids) : { data: [] };
  return c.json({
    items: (data ?? []).map((d) => ({ id: d.id, actor_name: names?.find((n) => n.id === d.actor_id)?.display_name ?? null, action: d.action, target_type: d.target_type, target_id: d.target_id, metadata: d.metadata, created_at: d.created_at })),
    pagination: { page: pg.page, page_size: pg.size, total: count ?? 0 },
  });
});

admin.post("/v1/partner/check", async (c) => {
  const key = c.req.header("x-api-key") ?? "";
  if (!key.startsWith("tt_live_")) throw err(401, "invalid_api_key", "Khoá API không hợp lệ hoặc đã bị thu hồi.");
  const { data: k } = await db.from("api_keys").select("*").eq("key_hash", await sha256(key)).is("revoked_at", null).maybeSingle();
  if (!k) throw err(401, "invalid_api_key", "Khoá API không hợp lệ hoặc đã bị thu hồi.");
  await rateLimit(`ptn:${k.id}`, 60, 60, "Vượt giới hạn 60 yêu cầu/phút cho khoá API này.");
  const p = CheckCreate.safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  const actor = { ...(await getActor(c)), userId: null, deviceHash: null, key: `k:${k.id}`, role: null };
  const row = await runCheck(c, actor, p.data, "api", k.id);
  await db.from("api_keys").update({ usage_count: (k.usage_count ?? 0) + 1, last_used_at: new Date().toISOString() }).eq("id", k.id);
  return c.json({ ...serializeCheck(row, null), mine: false });
});
