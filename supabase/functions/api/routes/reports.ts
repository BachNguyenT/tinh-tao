// E3 Reporting: US-09, US-10, US-12 + draft from check
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../lib/db.ts";
import { body, err, getActor, notFound, page, rateLimit, requireUser, track, zfail } from "../lib/http.ts";
import { toIndicator } from "./public.ts";
import { background, triageReport } from "../lib/triage.ts";

export const reports = new Hono();

const IndicatorInput = z.object({ kind: z.enum(["phone", "account", "url", "domain"]), value: z.string().max(500), bank: z.string().max(40).optional() });
const ReportCreate = z.object({
  check_id: z.string().uuid().nullable().optional(),
  scam_type_slug: z.string().max(60).nullable().optional(),
  channel: z.enum(["phone_call", "sms", "zalo", "facebook", "website", "email", "other"]),
  description: z.string().max(4000),
  amount_lost: z.number().int().min(0).max(10_000_000_000).nullable().optional(),
  occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  indicators: z.array(IndicatorInput).max(10),
  confirm_truthful: z.boolean(),
});

// deno-lint-ignore no-explicit-any
export async function serializeReports(rows: any[]) {
  if (!rows.length) return [];
  const { data: links } = await db.from("report_indicators").select("report_id, indicators(*)").in("report_id", rows.map((r) => r.id));
  return rows.map((r) => ({
    id: r.id, status: r.status, status_reason: r.status_reason, scam_type_slug: r.scam_type_slug, channel: r.channel, description: r.description,
    amount_lost: r.amount_lost, occurred_on: r.occurred_on, created_at: r.created_at, updated_at: r.updated_at,
    // deno-lint-ignore no-explicit-any
    indicators: (links ?? []).filter((l: any) => l.report_id === r.id && l.indicators).map((l: any) => ({
      id: l.indicators.id, kind: l.indicators.kind, value: l.indicators.value_normalized, display: l.indicators.display_value,
      status: l.indicators.status, report_count: l.indicators.report_count, last_seen_at: l.indicators.last_seen_at, status_changed_at: l.indicators.updated_at,
    })),
  }));
}

reports.post("/v1/reports", async (c) => {
  const a = await requireUser(c);
  const p = ReportCreate.safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  const b = p.data;
  if (!b.confirm_truthful) throw err(422, "confirmation_required", "Vui lòng xác nhận thông tin là trung thực.");
  const inds = [];
  for (const i of b.indicators) {
    const n = toIndicator(i.kind, i.value, i.bank);
    if (!n) throw err(422, "invalid_indicator", `Chỉ dấu không hợp lệ: ${i.value}`);
    inds.push(n);
  }
  if (!inds.length && b.description.trim().length < 30) {
    throw err(422, "insufficient_detail", "Hãy thêm ít nhất một số điện thoại, số tài khoản, đường link, hoặc mô tả chi tiết hơn.");
  }
  await rateLimit(`rep:${a.userId}`, 3600, 5, "Bạn đã gửi quá nhiều báo cáo trong 1 giờ. Vui lòng thử lại sau.");
  let checkId = b.check_id ?? null;
  if (checkId) {
    const { data: chk } = await db.from("checks").select("id, user_id, device_hash").eq("id", checkId).maybeSingle();
    if (!chk || (chk.user_id && chk.user_id !== a.userId) || (!chk.user_id && chk.device_hash !== a.deviceHash)) checkId = null;
  }
  const { data: rid, error } = await db.rpc("create_report", {
    p_reporter: a.userId, p_check: checkId, p_scam_type: b.scam_type_slug ?? null, p_channel: b.channel, p_description: b.description.trim(),
    p_amount: b.amount_lost ?? null, p_occurred: b.occurred_on ?? null, p_indicators: inds,
  });
  if (error) throw error;
  await track("report_submitted", a, { channel: b.channel, has_check: !!checkId });
  const t = background(triageReport(rid as string));
  if (t) await t;
  const { data: row } = await db.from("reports").select("*").eq("id", rid).single();
  return c.json((await serializeReports([row]))[0], 201);
});

reports.get("/v1/reports/draft-from-check/:id", async (c) => {
  const actor = await getActor(c);
  const { data: chk } = await db.from("checks").select("*").eq("id", c.req.param("id")).maybeSingle();
  const mine = chk && ((chk.user_id && chk.user_id === actor.userId) || (chk.device_hash && chk.device_hash === actor.deviceHash));
  if (!mine) throw notFound("Không tìm thấy kết quả này.");
  const v = chk.verdict ?? {};
  const channel = chk.kind === "url" ? "website" : chk.kind === "phone" ? "phone_call" : chk.kind === "image" ? "zalo" : chk.kind === "text" ? "sms" : "other";
  const content = chk.kind === "transfer" ? "" : `\n\nNội dung: ${(chk.input_text ?? v.extracted_text ?? "").slice(0, 1500)}`;
  return c.json({
    check_id: chk.id, scam_type_slug: v.scam_type ?? null, channel,
    description: `${v.headline ?? ""}. ${v.explanation ?? ""}${content}`.trim(),
    // deno-lint-ignore no-explicit-any
    indicators: (v.indicators ?? []).map((i: any) => ({ kind: i.kind, value: i.value })),
  });
});

reports.get("/v1/me/reports", async (c) => {
  const a = await requireUser(c);
  const pg = page(c);
  const { data, count } = await db.from("reports").select("*", { count: "exact" }).eq("reporter_id", a.userId)
    .order("created_at", { ascending: false }).range(pg.from, pg.to);
  return c.json({ items: await serializeReports(data ?? []), pagination: { page: pg.page, page_size: pg.size, total: count ?? 0 } });
});
reports.get("/v1/me/reports/:id", async (c) => {
  const a = await requireUser(c);
  const { data } = await db.from("reports").select("*").eq("id", c.req.param("id")).eq("reporter_id", a.userId).maybeSingle();
  if (!data) throw notFound("Không tìm thấy báo cáo.");
  return c.json((await serializeReports([data]))[0]);
});

export async function notify(userId: string, kind: string, title: string, bodyText: string, link: string | null) {
  await db.from("notifications").insert({ user_id: userId, kind, title, body: bodyText, link });
}
