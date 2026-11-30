// Public endpoints: health, lookup, alerts, library, appeals, events (US-04, US-07, US-11, US-13a, US-17, US-44, US-45)
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../lib/db.ts";
import { aiAvailable, aiConfigured, PRIMARY } from "../lib/gemini.ts";
import { lookupIndicators } from "../lib/analyze.ts";
import { normAccount, normPhone, normUrl, displayPhone, IndicatorIn } from "../lib/normalize.ts";
import { body, err, getActor, notFound, page, rateLimit, track, zfail } from "../lib/http.ts";

export const pub = new Hono();
export const VERSION = "1.0.0";

pub.get("/v1/health", async (c) => {
  const { error } = await db.from("scam_types").select("id").limit(1);
  const ai = aiConfigured() && aiAvailable();
  return c.json({ status: !error && ai ? "ok" : "degraded", ai: { available: ai, model: PRIMARY }, db: { ok: !error }, version: VERSION });
});

export function toIndicator(kind: string, value: string, bank?: string): IndicatorIn | null {
  if (kind === "phone") { const p = normPhone(value); return p ? { kind: "phone", value: p, display: displayPhone(p) } : null; }
  if (kind === "account") { const a = normAccount(value); return a ? { kind: "account", value: a, display: a, bank: bank ?? null } : null; }
  if (kind === "url" || kind === "domain") { const n = normUrl(value); return n ? { kind: "domain", value: n.domain, display: n.host } : null; }
  return null;
}
const invalidMsg: Record<string, string> = { phone: "Số điện thoại không hợp lệ", account: "Số tài khoản chỉ gồm 6–19 chữ số", url: "Đường link không hợp lệ", domain: "Đường link không hợp lệ" };

pub.get("/v1/indicators/lookup", async (c) => {
  const kind = c.req.query("kind") ?? "", value = c.req.query("value") ?? "";
  const ind = toIndicator(kind, value);
  if (!ind) throw err(422, "invalid_indicator", invalidMsg[kind] ?? "Giá trị không hợp lệ");
  const [ref] = await lookupIndicators([ind]);
  return c.json(ref);
});

// deno-lint-ignore no-explicit-any
export async function serializeCampaigns(rows: any[]) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const { data: reps } = await db.from("reports").select("campaign_id").in("campaign_id", ids);
  const { data: types } = await db.from("scam_types").select("slug, name");
  return rows.map((r) => ({
    id: r.id, title: r.title, scam_type_slug: r.scam_type_slug, scam_type_name: types?.find((t) => t.slug === r.scam_type_slug)?.name ?? null,
    severity: r.severity, warning: r.warning, signs: r.signs, actions: r.actions, status: r.status, published_at: r.published_at,
    first_seen_at: r.first_seen_at, last_seen_at: r.last_seen_at, report_count: (reps ?? []).filter((x) => x.campaign_id === r.id).length,
    updated_at: r.updated_at, version: r.version,
  }));
}
export async function campaignIndicators(campaignId: string, confirmedOnly: boolean) {
  const { data: reps } = await db.from("reports").select("id").eq("campaign_id", campaignId);
  if (!reps?.length) return [];
  const { data: links } = await db.from("report_indicators").select("indicator_id").in("report_id", reps.map((r) => r.id));
  if (!links?.length) return [];
  let q = db.from("indicators").select("*").in("id", [...new Set(links.map((l) => l.indicator_id))]);
  if (confirmedOnly) q = q.eq("status", "confirmed");
  const { data } = await q;
  return (data ?? []).map((i) => ({ id: i.id, kind: i.kind, value: i.value_normalized, display: i.display_value, status: i.status, report_count: i.report_count, last_seen_at: i.last_seen_at, status_changed_at: i.updated_at }));
}

pub.get("/v1/campaigns", async (c) => {
  const pg = page(c);
  const { data, count } = await db.from("campaigns").select("*", { count: "exact" }).eq("status", "published")
    .order("last_seen_at", { ascending: false, nullsFirst: false }).range(pg.from, pg.to);
  return c.json({ items: await serializeCampaigns(data ?? []), pagination: { page: pg.page, page_size: pg.size, total: count ?? 0 } });
});
pub.get("/v1/campaigns/:id", async (c) => {
  const id = c.req.param("id");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound("Không tìm thấy cảnh báo.");
  const { data } = await db.from("campaigns").select("*").eq("id", id).eq("status", "published").maybeSingle();
  if (!data) throw notFound("Không tìm thấy cảnh báo.");
  const [s] = await serializeCampaigns([data]);
  return c.json({ ...s, indicators: await campaignIndicators(id, true) });
});
pub.get("/v1/trends", async (c) => {
  const { data } = await db.rpc("public_trends");
  return c.json(data ?? []);
});

const typeCols = "slug, name, summary, how_it_works, signs, example, actions, icon, default_severity, published, updated_at";
pub.get("/v1/scam-types", async (c) => {
  const { data } = await db.from("scam_types").select(typeCols).eq("published", true).order("name");
  return c.json(data ?? []);
});
pub.get("/v1/scam-types/:slug", async (c) => {
  const { data } = await db.from("scam_types").select(typeCols).eq("slug", c.req.param("slug")).eq("published", true).maybeSingle();
  if (!data) throw notFound("Không tìm thấy thủ đoạn này.");
  return c.json(data);
});

const AppealCreate = z.object({
  kind: z.enum(["phone", "account", "url", "domain"]), value: z.string().max(500),
  relation: z.enum(["owner", "representative", "other"]),
  explanation: z.string().min(20, "Vui lòng giải thích rõ hơn (ít nhất 20 ký tự).").max(2000),
  contact_email: z.string().email("Vui lòng nhập email liên hệ hợp lệ."),
});
pub.post("/v1/appeals", async (c) => {
  const actor = await getActor(c);
  const p = AppealCreate.safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  await rateLimit(`appeal:${actor.ipHash}`, 86400, 3, "Bạn đã gửi quá nhiều yêu cầu hôm nay. Vui lòng thử lại vào ngày mai.");
  const ind = toIndicator(p.data.kind, p.data.value);
  if (!ind) throw err(422, "invalid_indicator", invalidMsg[p.data.kind]);
  const { data: row } = await db.from("indicators").select("*").eq("kind", ind.kind).eq("value_normalized", ind.value).maybeSingle();
  if (!row) throw err(422, "not_reported", "Chỉ dấu này chưa có báo cáo nào trên Tỉnh Táo.");
  const { data, error } = await db.from("appeals").insert({
    indicator_id: row.id, relation: p.data.relation, explanation: p.data.explanation, contact_email: p.data.contact_email, ip_hash: actor.ipHash,
  }).select("*").single();
  if (error) throw error;
  return c.json({
    id: data.id, status: data.status, relation: data.relation, explanation: data.explanation, decision_reason: null, created_at: data.created_at,
    indicator: { id: row.id, kind: row.kind, value: row.value_normalized, display: row.display_value, status: row.status, report_count: row.report_count, last_seen_at: row.last_seen_at, status_changed_at: row.updated_at },
  }, 201);
});

const EVENTS = ["page_view", "emergency_opened", "result_shared", "share_copied", "assistant_starter_used"] as const;
pub.post("/v1/events", async (c) => {
  const actor = await getActor(c);
  const p = z.object({ name: z.enum(EVENTS), props: z.record(z.union([z.string().max(200), z.number(), z.boolean()])).optional() }).safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  await rateLimit(`evt:${actor.key}`, 60, 120);
  await track(p.data.name, actor, p.data.props ?? {});
  if (p.data.name === "emergency_opened" && actor.userId) {
    const { familyAlert } = await import("./family.ts");
    await familyAlert(actor.userId, actor.displayName ?? "Thành viên");
  }
  return c.body(null, 204);
});
