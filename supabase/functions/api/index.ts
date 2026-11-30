// Tỉnh Táo API — Supabase Edge Function entry (Step 11 §3)
import { Hono } from "hono";
import { ApiError, corsHeaders, problem } from "./lib/http.ts";
import { checks } from "./routes/checks.ts";
import { pub } from "./routes/public.ts";
import { reports } from "./routes/reports.ts";
import { me } from "./routes/me.ts";
import { assistant } from "./routes/assistant.ts";
import { ops } from "./routes/ops.ts";
import { admin } from "./routes/admin.ts";
import { family } from "./routes/family.ts";
import { training } from "./routes/training.ts";

const app = new Hono().basePath("/api");

app.use("*", async (c, next) => {
  const t0 = Date.now();
  const rid = crypto.randomUUID();
  if (c.req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(c.req.header("origin") ?? "") });
  await next();
  for (const [k, v] of Object.entries(corsHeaders(c.req.header("origin") ?? ""))) c.res.headers.set(k, v);
  c.res.headers.set("x-request-id", rid);
  c.res.headers.set("cache-control", "no-store");
  console.log(JSON.stringify({ ts: new Date().toISOString(), level: "info", req_id: rid, method: c.req.method, route: c.req.routePath, status: c.res.status, ms: Date.now() - t0 }));
});

for (const r of [pub, checks, reports, me, assistant, ops, admin, family, training]) app.route("/", r);

app.notFound((c) => problem(c, new ApiError(404, "not_found", "Không tìm thấy trang.")));
app.onError((e, c) => {
  if (e instanceof ApiError) return problem(c, e);
  console.error(JSON.stringify({ level: "error", msg: "unhandled", err: String(e).slice(0, 500) }));
  return problem(c, new ApiError(500, "internal_error", "Đã có lỗi xảy ra. Vui lòng thử lại."));
});

Deno.serve(app.fetch);
