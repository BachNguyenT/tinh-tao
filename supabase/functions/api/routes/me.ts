// E5 Account & privacy + notifications: US-12, US-13, US-14 (claim), US-20, US-21, US-22
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../lib/db.ts";
import { audit, body, err, isTrial, notFound, requireUser, track, zfail } from "../lib/http.ts";

export const me = new Hono();

me.get("/v1/me", async (c) => {
  const a = await requireUser(c);
  const { data: p } = await db.from("profiles").select("*").eq("id", a.userId).single();
  return c.json({ id: a.userId, email: a.email, display_name: p.display_name, role: p.role, created_at: p.created_at, trial: isTrial(a.email) });
});
me.patch("/v1/me", async (c) => {
  const a = await requireUser(c);
  const p = z.object({ display_name: z.string().trim().min(1, "Tên hiển thị cần 1–60 ký tự.").max(60, "Tên hiển thị cần 1–60 ký tự.").optional() }).safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  const { data } = await db.from("profiles").update({ ...p.data, updated_at: new Date().toISOString() }).eq("id", a.userId).select("*").single();
  return c.json({ id: a.userId, email: a.email, display_name: data.display_name, role: data.role, created_at: data.created_at, trial: isTrial(a.email) });
});

me.post("/v1/me/claim-device", async (c) => {
  const a = await requireUser(c);
  if (!a.deviceHash) return c.json({ claimed: 0 });
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { data } = await db.from("checks").update({ user_id: a.userId }).is("user_id", null).eq("device_hash", a.deviceHash).gte("created_at", since).select("id");
  const { count } = await db.from("analytics_events").select("id", { count: "exact", head: true }).eq("name", "user_signed_up").eq("props->>uid_hash", a.userId.slice(0, 8));
  if (!count) await track("user_signed_up", a, { uid_hash: a.userId.slice(0, 8) });
  return c.json({ claimed: data?.length ?? 0 });
});

me.get("/v1/me/notifications", async (c) => {
  const a = await requireUser(c);
  const { data } = await db.from("notifications").select("*").eq("user_id", a.userId).order("created_at", { ascending: false }).limit(50);
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", a.userId).is("read_at", null);
  return c.json({ items: data ?? [], unread: count ?? 0 });
});
me.post("/v1/me/notifications/read-all", async (c) => {
  const a = await requireUser(c);
  await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", a.userId).is("read_at", null);
  return c.body(null, 204);
});
me.post("/v1/me/notifications/:id/read", async (c) => {
  const a = await requireUser(c);
  const { data } = await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", c.req.param("id")).eq("user_id", a.userId).select("id");
  if (!data?.length) throw notFound("Không tìm thấy thông báo.");
  return c.body(null, 204);
});

me.get("/v1/me/export", async (c) => {
  const a = await requireUser(c);
  const uid = a.userId;
  const [profile, consents, checks, feedback, reports, convs, notifs, circles, training] = await Promise.all([
    db.from("profiles").select("*").eq("id", uid).single(),
    db.from("consents").select("kind, version, accepted_at").eq("user_id", uid),
    db.from("checks").select("id, kind, input_text, input_meta, level, score, verdict, created_at, stopped_at").eq("user_id", uid),
    db.from("check_feedback").select("check_id, is_correct, comment, created_at").eq("actor_key", `u:${uid}`),
    db.from("reports").select("id, channel, description, amount_lost, occurred_on, status, created_at").eq("reporter_id", uid),
    db.from("conversations").select("id, title, created_at, messages(role, content, created_at)").eq("user_id", uid),
    db.from("notifications").select("kind, title, body, created_at, read_at").eq("user_id", uid),
    db.from("circle_members").select("role, joined_at, circles(name)").eq("user_id", uid),
    db.from("training_rounds").select("scenario, is_scam, answer, correct, created_at").eq("user_id", uid),
  ]);
  await track("data_exported", a, {});
  return c.json({
    exported_at: new Date().toISOString(), account: { id: uid, email: a.email, display_name: profile.data?.display_name, role: profile.data?.role, created_at: profile.data?.created_at },
    consents: consents.data ?? [], checks: checks.data ?? [], feedback: feedback.data ?? [], reports: reports.data ?? [], appeals: [],
    conversations: convs.data ?? [], notifications: notifs.data ?? [], circles: circles.data ?? [], training: training.data ?? [],
  }, 200, { "content-disposition": 'attachment; filename="tinh-tao-du-lieu-cua-toi.json"' });
});

me.delete("/v1/me", async (c) => {
  const a = await requireUser(c);
  if (isTrial(a.email)) throw err(409, "trial_account", "Tài khoản dùng thử dùng chung không thể xoá. Hãy tự đăng ký tài khoản riêng để thử chức năng này.");
  if (a.role === "admin") {
    const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
    if ((count ?? 0) <= 1) throw err(409, "last_admin", "Phải có ít nhất một quản trị viên.");
  }
  await db.from("check_feedback").delete().eq("actor_key", `u:${a.userId}`);
  const { error } = await db.auth.admin.deleteUser(a.userId);
  if (error) throw error;
  await audit(null, "account_deleted", "profile", null, {});
  await track("account_deleted", null, {});
  return c.body(null, 204);
});
