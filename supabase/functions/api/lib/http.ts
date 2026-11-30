// HTTP helpers: problem+json, actor context, hashing (Step 11 §3, §8)
import type { Context } from "hono";
import { db } from "./db.ts";

export class ApiError extends Error {
  constructor(public status: number, public type: string, public title: string, public extra: Record<string, unknown> = {}) {
    super(title);
  }
}
export const err = (status: number, type: string, title: string, extra: Record<string, unknown> = {}) =>
  new ApiError(status, type, title, extra);

export const notFound = (what = "Không tìm thấy dữ liệu.") => err(404, "not_found", what);
export const forbidden = () => err(403, "forbidden", "Bạn không có quyền truy cập khu vực vận hành.");
export const unauthorized = () => err(401, "unauthorized", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");

export function problem(c: Context, e: ApiError) {
  return new Response(JSON.stringify({ type: e.type, title: e.title, status: e.status, ...e.extra }), {
    status: e.status,
    headers: { "content-type": "application/problem+json", ...corsHeaders(c.req.header("origin") ?? "") },
  });
}

const allowed = (Deno.env.get("ALLOWED_ORIGINS") ?? "http://localhost:5173").split(",").map((s) => s.trim()).filter(Boolean);
export function corsHeaders(origin: string): Record<string, string> {
  const ok = allowed.includes(origin) || allowed.includes("*");
  return ok
    ? {
      "access-control-allow-origin": origin,
      "access-control-allow-headers": "authorization, x-device-id, x-api-key, content-type, apikey, x-client-info",
      "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "access-control-expose-headers": "x-request-id",
      "access-control-max-age": "86400",
      vary: "origin",
    }
    : { vary: "origin" };
}

const pepper = Deno.env.get("DEVICE_PEPPER") ?? "dev-pepper";
export async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const peppered = (s: string) => sha256(pepper + ":" + s);

export type Role = "user" | "analyst" | "admin";
export interface Actor {
  userId: string | null;
  email: string | null;
  role: Role | null;
  displayName: string | null;
  deviceHash: string | null;
  ipHash: string;
  key: string; // stable actor key for rate limits/feedback
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getActor(c: Context): Promise<Actor> {
  const cached = c.get("actor") as Actor | undefined;
  if (cached) return cached;
  const ip = (c.req.header("x-forwarded-for") ?? c.req.header("cf-connecting-ip") ?? "0.0.0.0").split(",")[0].trim();
  const ipHash = await peppered("ip:" + ip);
  const dev = c.req.header("x-device-id") ?? "";
  const deviceHash = UUID.test(dev) ? await peppered("dev:" + dev.toLowerCase()) : null;
  let userId: string | null = null, email: string | null = null, role: Role | null = null, displayName: string | null = null;
  const auth = c.req.header("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (token && token.split(".").length === 3) {
    const { data, error } = await db.auth.getUser(token);
    if (error || !data?.user) {
      // anon-key JWTs (no sub) are treated as guests; expired user tokens are 401
      const payload = decodeJwt(token);
      if (payload?.sub) throw unauthorized();
    } else {
      userId = data.user.id;
      email = data.user.email ?? null;
      const { data: p } = await db.from("profiles").select("role, display_name").eq("id", userId).maybeSingle();
      role = (p?.role as Role) ?? "user";
      displayName = p?.display_name ?? null;
    }
  }
  const actor: Actor = {
    userId, email, role, displayName, deviceHash, ipHash,
    key: userId ? `u:${userId}` : deviceHash ? `d:${deviceHash}` : `i:${ipHash}`,
  };
  c.set("actor", actor);
  return actor;
}

function decodeJwt(t: string): Record<string, unknown> | null {
  try {
    const p = t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(p + "=".repeat((4 - (p.length % 4)) % 4)));
  } catch {
    return null;
  }
}

export async function requireUser(c: Context): Promise<Actor & { userId: string; role: Role }> {
  const a = await getActor(c);
  if (!a.userId) throw err(401, "unauthorized", "Bạn cần đăng nhập để dùng chức năng này.");
  return a as Actor & { userId: string; role: Role };
}
export async function requireRole(c: Context, role: "analyst" | "admin") {
  const a = await requireUser(c);
  if (role === "analyst" && a.role !== "analyst" && a.role !== "admin") throw forbidden();
  if (role === "admin" && a.role !== "admin") throw err(403, "forbidden", "Chỉ quản trị viên mới truy cập được.");
  return a;
}

export async function rateLimit(key: string, windowSeconds: number, limit: number, title?: string) {
  const { data, error } = await db.rpc("rl_hit", { p_key: key, p_window_seconds: windowSeconds, p_limit: limit });
  if (error) return; // fail open on limiter errors (logged by platform)
  const row = Array.isArray(data) ? data[0] : data;
  if (row && row.allowed === false) {
    throw err(429, "rate_limited",
      title ?? `Bạn đã kiểm tra quá nhiều lần trong thời gian ngắn. Vui lòng thử lại sau ${row.retry_after} giây.`,
      { retry_after: row.retry_after });
  }
}

export async function audit(actorId: string | null, action: string, targetType: string | null, targetId: string | null, metadata: Record<string, unknown> = {}) {
  await db.from("audit_log").insert({ actor_id: actorId, action, target_type: targetType, target_id: targetId, metadata });
}

export async function track(name: string, actor: Actor | null, props: Record<string, unknown> = {}) {
  const actorHash = actor ? await sha256(actor.key) : null;
  await db.from("analytics_events").insert({ name, actor_hash: actorHash, props });
}

export function page(c: Context, size = 20) {
  const p = Math.max(1, parseInt(c.req.query("page") ?? "1") || 1);
  return { page: p, size, from: (p - 1) * size, to: (p - 1) * size + size - 1 };
}

export async function body<T = Record<string, unknown>>(c: Context): Promise<T> {
  try {
    return await c.req.json<T>();
  } catch {
    throw err(400, "bad_request", "Dữ liệu gửi lên không hợp lệ.");
  }
}

export function zfail(issues: { path: (string | number)[]; message: string }[]) {
  const errors: Record<string, string> = {};
  for (const i of issues) errors[i.path.join(".") || "_"] = i.message;
  return err(422, "validation_error", Object.values(errors)[0] ?? "Dữ liệu không hợp lệ.", { errors });
}

// D-32: shared trial accounts used by judges cannot be deleted or have their role changed.
export const TRIAL_EMAILS = new Set((Deno.env.get("TRIAL_EMAILS") ?? "giamkhao.user@example.com,giamkhao.ops@example.com,giamkhao.admin@example.com").split(",").map((s) => s.trim().toLowerCase()));
export const isTrial = (email?: string | null) => !!email && TRIAL_EMAILS.has(email.toLowerCase());
