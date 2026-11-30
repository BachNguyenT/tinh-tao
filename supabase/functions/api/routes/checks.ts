// E1 Scam Check Engine: US-01…US-07, US-14, US-15
import { Hono, type Context } from "hono";
import { z } from "zod";
import { db } from "../lib/db.ts";
import { analyze, AnalyzeIn, contentKey } from "../lib/analyze.ts";
import { normAccount, normPhone, normUrl, maskText, maskTail } from "../lib/normalize.ts";
import { Actor, body, err, getActor, notFound, page, rateLimit, requireUser, sha256, track, zfail } from "../lib/http.ts";
import { familyAlert } from "./family.ts";

export const checks = new Hono();

const Transfer = z.object({
  account: z.string().regex(/^[0-9 ]{6,23}$/, "Số tài khoản chỉ gồm 6–19 chữ số").optional(),
  bank: z.string().max(40).optional(),
  phone: z.string().max(20).optional(),
  amount: z.number({ invalid_type_error: "Nhập số tiền" }).int().min(1000, "Số tiền không hợp lệ").max(10_000_000_000, "Số tiền không hợp lệ"),
  purpose: z.enum(["shopping", "deposit_rent", "investment", "fine_tax_fee", "loan_or_help", "other"]),
  requester: z.enum(["stranger_online", "acquaintance_message", "authority_call", "shop_platform", "other"]),
  story: z.string().max(2000).optional(),
});
export const CheckCreate = z.object({
  kind: z.enum(["text", "image", "url", "phone", "account", "transfer"]),
  content: z.string().max(5000, "Nội dung quá dài (tối đa 5.000 ký tự).").optional(),
  bank: z.string().max(40).optional(),
  image_base64: z.string().optional(),
  image_mime: z.enum(["image/png", "image/jpeg", "image/webp"]).optional(),
  transfer: Transfer.optional(),
});

export function toAnalyzeInput(b: z.infer<typeof CheckCreate>): AnalyzeIn {
  const c = (b.content ?? "").trim();
  switch (b.kind) {
    case "text":
      if (c.length < 10) throw err(422, "content_too_short", "Hãy dán nội dung đầy đủ hơn (ít nhất 10 ký tự).");
      return { kind: "text", content: c };
    case "url":
      if (!normUrl(c)) throw err(422, "invalid_url", "Đường link không hợp lệ");
      return { kind: "url", content: c };
    case "phone":
      if (!normPhone(c)) throw err(422, "invalid_phone", "Số điện thoại không hợp lệ");
      return { kind: "phone", content: c };
    case "account":
      if (!normAccount(c)) throw err(422, "invalid_account", "Số tài khoản chỉ gồm 6–19 chữ số");
      return { kind: "account", content: c, bank: b.bank };
    case "transfer": {
      const t = b.transfer;
      if (!t) throw err(422, "validation_error", "Nhập số tiền");
      if (!t.account && !t.phone) throw err(422, "validation_error", "Nhập số tài khoản hoặc số điện thoại người nhận");
      if (t.account && !normAccount(t.account)) throw err(422, "invalid_account", "Số tài khoản chỉ gồm 6–19 chữ số");
      if (t.phone && !normPhone(t.phone)) throw err(422, "invalid_phone", "Số điện thoại không hợp lệ");
      return { kind: "transfer", transfer: t };
    }
    case "image": {
      if (!b.image_base64 || !b.image_mime) throw err(422, "invalid_image", "Chỉ nhận ảnh PNG, JPG, WebP dưới 4 MB.");
      const bytes = Math.floor((b.image_base64.length * 3) / 4);
      if (bytes > 4 * 1024 * 1024) throw err(422, "invalid_image", "Chỉ nhận ảnh PNG, JPG, WebP dưới 4 MB.");
      return { kind: "image", image: { b64: b.image_base64, mime: b.image_mime } };
    }
  }
}

// deno-lint-ignore no-explicit-any
export function serializeCheck(row: any, actor: Actor | null, feedback: boolean | null = null) {
  const mine = !!actor && ((!!row.user_id && row.user_id === actor.userId) || (!!row.device_hash && row.device_hash === actor.deviceHash));
  return {
    id: row.id, kind: row.kind, input_text: row.input_text, input_meta: row.input_meta ?? {}, level: row.level, score: row.score,
    verdict: row.verdict, engine: row.engine, model: row.model, degraded: row.degraded, cached: row.cached, latency_ms: row.latency_ms,
    stopped: !!row.stopped_at, feedback, share_token: mine ? row.share_token : null, mine, created_at: row.created_at,
  };
}

export async function runCheck(c: Context, actor: Actor, b: z.infer<typeof CheckCreate>, channel: "web" | "api" | "assistant", apiKeyId: string | null = null) {
  const input = toAnalyzeInput(b);
  const hash = await sha256(input.kind + "|" + contentKey(input));
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count: priorCount } = await db.from("checks").select("id", { count: "exact", head: true })
    .or(actor.userId ? `user_id.eq.${actor.userId}` : `device_hash.eq.${actor.deviceHash ?? "none"}`);
  await track("check_submitted", actor, { kind: input.kind, channel, first: (priorCount ?? 0) === 0 });

  const { data: hit } = input.kind === "image" ? { data: null } : await db.from("checks")
    .select("*").eq("content_hash", hash).eq("kind", input.kind).eq("engine", "ai").gte("created_at", since)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();

  // deno-lint-ignore no-explicit-any
  let row: any;
  const base = { user_id: actor.userId, device_hash: actor.deviceHash, kind: input.kind, channel, api_key_id: apiKeyId, content_hash: hash };
  if (hit) {
    const { data, error } = await db.from("checks").insert({
      ...base, input_text: hit.input_text, input_meta: hit.input_meta, level: hit.level, score: hit.score, scam_type_slug: hit.scam_type_slug,
      verdict: hit.verdict, engine: hit.engine, model: hit.model, degraded: false, cached: true, latency_ms: 0,
    }).select("*").single();
    if (error) throw error;
    row = data;
  } else {
    const out = await analyze(input);
    const { data, error } = await db.from("checks").insert({
      ...base, input_text: out.inputText?.slice(0, 5000) ?? null, input_meta: out.inputMeta, level: out.verdict.level, score: out.verdict.score,
      scam_type_slug: out.verdict.scam_type, verdict: out.verdict, engine: out.engine, model: out.model, degraded: out.degraded, cached: false,
      latency_ms: out.latencyMs,
    }).select("*").single();
    if (error) throw error;
    row = data;
  }
  await track("check_completed", actor, { kind: row.kind, level: row.level, engine: row.engine, latency_ms: row.latency_ms, cached: row.cached, channel });
  if (actor.userId && (row.level === "danger" || row.level === "scam")) await familyAlert(actor.userId, actor.displayName ?? "Thành viên");
  return row;
}

checks.post("/v1/checks", async (c) => {
  const actor = await getActor(c);
  const parsed = CheckCreate.safeParse(await body(c));
  if (!parsed.success) throw zfail(parsed.error.issues);
  if (actor.userId) {
    await rateLimit(`chk:u:${actor.userId}:m`, 60, 30);
    await rateLimit(`chk:u:${actor.userId}:d`, 86400, 300);
  } else {
    // D-33: judges/families may share one public IP (NAT) — generous per-IP caps, tighter per-device caps
    if (actor.deviceHash) {
      await rateLimit(`chk:dev:${actor.deviceHash}:m`, 60, 10);
      await rateLimit(`chk:dev:${actor.deviceHash}:d`, 86400, 150);
    }
    await rateLimit(`chk:ip:${actor.ipHash}:m`, 60, 30);
    await rateLimit(`chk:ip:${actor.ipHash}:d`, 86400, 1500);
  }
  const row = await runCheck(c, actor, parsed.data, "web");
  return c.json(serializeCheck(row, actor), 201);
});

async function ownedCheck(c: Context, id: string) {
  const actor = await getActor(c);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound("Không tìm thấy kết quả này.");
  const { data: row } = await db.from("checks").select("*").eq("id", id).maybeSingle();
  if (!row) throw notFound("Không tìm thấy kết quả này.");
  const mine = (!!row.user_id && row.user_id === actor.userId) || (!!row.device_hash && row.device_hash === actor.deviceHash && (!row.user_id || row.user_id === actor.userId));
  return { actor, row, mine };
}

checks.get("/v1/checks/:id", async (c) => {
  const { actor, row, mine } = await ownedCheck(c, c.req.param("id"));
  if (!mine) throw notFound("Không tìm thấy kết quả này.");
  const { data: fb } = await db.from("check_feedback").select("is_correct").eq("check_id", row.id).eq("actor_key", actor.key).maybeSingle();
  return c.json(serializeCheck(row, actor, fb?.is_correct ?? null));
});

checks.delete("/v1/checks/:id", async (c) => {
  const a = await requireUser(c);
  const { data } = await db.from("checks").delete().eq("id", c.req.param("id")).eq("user_id", a.userId).select("id");
  if (!data?.length) throw notFound("Không tìm thấy kết quả này.");
  return c.body(null, 204);
});

checks.post("/v1/checks/:id/feedback", async (c) => {
  const { actor, row, mine } = await ownedCheck(c, c.req.param("id"));
  if (!mine) throw err(403, "forbidden", "Bạn chỉ có thể đánh giá kết quả của chính mình.");
  const p = z.object({ is_correct: z.boolean(), comment: z.string().max(500).optional() }).safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  await db.from("check_feedback").upsert({ check_id: row.id, actor_key: actor.key, is_correct: p.data.is_correct, comment: p.data.comment ?? null }, { onConflict: "check_id,actor_key" });
  await track("verdict_feedback", actor, { is_correct: p.data.is_correct, level: row.level });
  return c.body(null, 204);
});

checks.post("/v1/checks/:id/stop", async (c) => {
  const { actor, row, mine } = await ownedCheck(c, c.req.param("id"));
  if (!mine) throw err(403, "forbidden", "Bạn chỉ có thể cập nhật kết quả của chính mình.");
  if (!row.stopped_at) {
    await db.from("checks").update({ stopped_at: new Date().toISOString() }).eq("id", row.id);
    await track("scam_stopped", actor, { level: row.level });
  }
  return c.body(null, 204);
});

export function shareText(level: string, verdict: { scam_type_name?: string | null; red_flags?: { label: string }[] }, link: string) {
  const lv: Record<string, string> = { scam: "LỪA ĐẢO", danger: "NGUY HIỂM", caution: "CẦN THẬN TRỌNG", safe: "AN TOÀN", unknown: "CHƯA RÕ" };
  const flags = (verdict.red_flags ?? []).slice(0, 2).map((f) => f.label).join("; ");
  return `⚠️ Tỉnh Táo cảnh báo (${lv[level] ?? level}): ${verdict.scam_type_name ? `có dấu hiệu "${verdict.scam_type_name}". ` : ""}${flags ? flags + ". " : ""}` +
    `${level === "scam" || level === "danger" ? "Đừng chuyển tiền, đừng bấm link, đừng đưa mã OTP. " : ""}Xem chi tiết: ${link}`;
}

checks.post("/v1/checks/:id/share", async (c) => {
  const { actor, row, mine } = await ownedCheck(c, c.req.param("id"));
  if (!mine) throw err(403, "forbidden", "Bạn chỉ có thể chia sẻ kết quả của chính mình.");
  let token = row.share_token as string | null;
  if (!token) {
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    await db.from("checks").update({ share_token: token }).eq("id", row.id);
  }
  const site = Deno.env.get("SITE_URL") ?? "";
  await track("result_shared", actor, { level: row.level });
  return c.json({ token, share_text: shareText(row.level, row.verdict, `${site}/#/s/${token}`) });
});

checks.get("/v1/shared/:token", async (c) => {
  const token = c.req.param("token");
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(token)) throw notFound("Liên kết chia sẻ không tồn tại hoặc đã bị xoá.");
  const { data: row } = await db.from("checks").select("*").eq("share_token", token).maybeSingle();
  if (!row) throw notFound("Liên kết chia sẻ không tồn tại hoặc đã bị xoá.");
  const v = structuredClone(row.verdict);
  // deno-lint-ignore no-explicit-any
  v.indicators = (v.indicators ?? []).map((i: any) => ({ ...i, value: i.kind === "phone" || i.kind === "account" ? maskTail(i.value) : i.value, display: i.kind === "phone" || i.kind === "account" ? maskTail(i.value) : i.display, id: null }));
  // deno-lint-ignore no-explicit-any
  v.red_flags = (v.red_flags ?? []).map((f: any) => ({ ...f, evidence: f.evidence ? maskText(f.evidence) : f.evidence }));
  if (v.extracted_text) v.extracted_text = maskText(v.extracted_text);
  const preview = row.kind === "transfer" ? null : row.kind === "phone" || row.kind === "account" ? maskTail(row.input_text ?? "") : row.input_text ? maskText(row.input_text).slice(0, 600) : null;
  return c.json({ kind: row.kind, preview, level: row.level, score: row.score, verdict: v, created_at: row.created_at });
});

checks.get("/v1/me/checks", async (c) => {
  const a = await requireUser(c);
  const pg = page(c);
  let q = db.from("checks").select("id, kind, level, score, input_text, input_meta, verdict, created_at", { count: "exact" }).eq("user_id", a.userId);
  const level = c.req.query("level");
  if (level) q = q.eq("level", level);
  const { data, count } = await q.order("created_at", { ascending: false }).range(pg.from, pg.to);
  return c.json({
    items: (data ?? []).map((r) => ({
      id: r.id, kind: r.kind, level: r.level, score: r.score, created_at: r.created_at, scam_type_name: r.verdict?.scam_type_name ?? null,
      preview: r.kind === "transfer" ? `Chuyển ${Number(r.input_meta?.transfer?.amount ?? 0).toLocaleString("vi-VN")} đ` : (r.input_text ?? r.verdict?.extracted_text ?? "Ảnh chụp màn hình").slice(0, 140),
    })),
    pagination: { page: pg.page, page_size: pg.size, total: count ?? 0 },
  });
});
