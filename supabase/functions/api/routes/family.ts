// R2 Family circle: US-18
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../lib/db.ts";
import { body, err, notFound, requireUser, zfail } from "../lib/http.ts";

export const family = new Hono();

const code = () => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return [...crypto.getRandomValues(new Uint8Array(6))].map((b) => a[b % a.length]).join(""); };

export async function familyAlert(userId: string, name: string) {
  const { data: mine } = await db.from("circle_members").select("circle_id").eq("user_id", userId).eq("role", "protected");
  if (!mine?.length) return;
  const { data: guardians } = await db.from("circle_members").select("user_id").in("circle_id", mine.map((m) => m.circle_id)).eq("role", "guardian").neq("user_id", userId);
  const ids = [...new Set((guardians ?? []).map((g) => g.user_id))];
  if (ids.length) await db.from("notifications").insert(ids.map((uid) => ({ user_id: uid, kind: "family_alert", title: `${name} vừa gặp một nội dung nguy hiểm`, body: "Hãy gọi hỏi thăm và nhắc người thân không chuyển tiền, không cung cấp OTP.", link: "#/gia-dinh" })));
}

async function circleView(circleId: string, userId: string) {
  const { data: c } = await db.from("circles").select("*, circle_members(user_id, role, profiles(display_name))").eq("id", circleId).maybeSingle();
  // deno-lint-ignore no-explicit-any
  const members = (c?.circle_members ?? []) as any[];
  const me = members.find((m) => m.user_id === userId);
  if (!c || !me) throw notFound("Không tìm thấy nhóm gia đình.");
  return {
    id: c.id, name: c.name, my_role: me.role,
    invite_code: me.role === "guardian" ? c.invite_code : null, invite_expires_at: me.role === "guardian" ? c.invite_expires_at : null,
    members: members.map((m) => ({ user_id: m.user_id, display_name: m.profiles?.display_name ?? "", role: m.role })),
  };
}

family.get("/v1/me/circles", async (c) => {
  const a = await requireUser(c);
  const { data } = await db.from("circle_members").select("circle_id").eq("user_id", a.userId);
  return c.json(await Promise.all((data ?? []).map((m) => circleView(m.circle_id, a.userId))));
});
family.post("/v1/circles", async (c) => {
  const a = await requireUser(c);
  const p = z.object({ name: z.string().trim().min(1, "Tên nhóm cần 1–60 ký tự.").max(60) }).safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  const { data, error } = await db.from("circles").insert({ name: p.data.name, invite_code: code(), invite_expires_at: new Date(Date.now() + 7 * 86400_000).toISOString(), created_by: a.userId }).select("id").single();
  if (error) throw error;
  await db.from("circle_members").insert({ circle_id: data.id, user_id: a.userId, role: "guardian" });
  return c.json(await circleView(data.id, a.userId), 201);
});
family.post("/v1/circles/join", async (c) => {
  const a = await requireUser(c);
  const p = z.object({ code: z.string().regex(/^[A-Za-z0-9]{6}$/, "Mã mời không hợp lệ hoặc đã hết hạn.") }).safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  const { data: circle } = await db.from("circles").select("*").eq("invite_code", p.data.code.toUpperCase()).gt("invite_expires_at", new Date().toISOString()).maybeSingle();
  if (!circle) throw err(404, "invalid_code", "Mã mời không hợp lệ hoặc đã hết hạn.");
  await db.from("circle_members").upsert({ circle_id: circle.id, user_id: a.userId, role: "protected" }, { onConflict: "circle_id,user_id", ignoreDuplicates: true });
  return c.json(await circleView(circle.id, a.userId));
});
family.post("/v1/circles/:id/invite", async (c) => {
  const a = await requireUser(c);
  const v = await circleView(c.req.param("id"), a.userId);
  if (v.my_role !== "guardian") throw notFound("Không tìm thấy nhóm gia đình.");
  await db.from("circles").update({ invite_code: code(), invite_expires_at: new Date(Date.now() + 7 * 86400_000).toISOString() }).eq("id", v.id);
  return c.json(await circleView(v.id, a.userId));
});
family.patch("/v1/circles/:id/members/me", async (c) => {
  const a = await requireUser(c);
  const p = z.object({ role: z.enum(["guardian", "protected"]) }).safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  const { data } = await db.from("circle_members").update({ role: p.data.role }).eq("circle_id", c.req.param("id")).eq("user_id", a.userId).select("circle_id");
  if (!data?.length) throw notFound("Không tìm thấy nhóm gia đình.");
  return c.json(await circleView(c.req.param("id"), a.userId));
});
family.delete("/v1/circles/:id/members/me", async (c) => {
  const a = await requireUser(c);
  const { data } = await db.from("circle_members").delete().eq("circle_id", c.req.param("id")).eq("user_id", a.userId).select("circle_id");
  if (!data?.length) throw notFound("Không tìm thấy nhóm gia đình.");
  const { count } = await db.from("circle_members").select("user_id", { count: "exact", head: true }).eq("circle_id", c.req.param("id"));
  if (!count) await db.from("circles").delete().eq("id", c.req.param("id"));
  return c.body(null, 204);
});
