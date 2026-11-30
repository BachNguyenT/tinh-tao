// R2 Training: US-19
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../lib/db.ts";
import { generateJson } from "../lib/gemini.ts";
import { body, err, notFound, rateLimit, requireUser, zfail } from "../lib/http.ts";

export const training = new Hono();

const LEGIT = [
  { scenario: "[Vietcombank] So du TK 0071xxxx892 +2,500,000VND luc 09:12 30/11. ND: Luong thang 11. SD: 12,340,000VND.", channel: "sms", explanation: "Tin biến động số dư thông thường: không có link, không yêu cầu bạn làm gì, không đòi mã OTP." },
  { scenario: "GHN: Don hang GHN123456VN cua ban dang duoc giao, shipper Tuan se goi truoc khi den. Tra cuu tai ung dung GHN chinh thuc.", channel: "sms", explanation: "Thông báo giao hàng không đòi phí chuyển khoản, không gửi link lạ, hướng dẫn dùng ứng dụng chính thức." },
  { scenario: "Mẹ ơi con đến nhà bà ngoại rồi nhé, tối con về ăn cơm. Mẹ nhớ mua thêm rau giúp con.", channel: "zalo", explanation: "Tin nhắn gia đình bình thường, không có yêu cầu tiền bạc hay thông tin nhạy cảm." },
];

training.post("/v1/training/rounds", async (c) => {
  const a = await requireUser(c);
  await rateLimit(`trn:${a.userId}`, 60, 20, "Bạn tạo tình huống quá nhanh, vui lòng chờ một chút.");
  const isScam = crypto.getRandomValues(new Uint8Array(1))[0] % 2 === 0;
  let s: { scenario: string; channel: string; explanation: string };
  try {
    const { value } = await generateJson<{ scenario: string; channel: string; explanation: string }>(
      `Bạn tạo bài luyện tập nhận diện lừa đảo cho người Việt. Tạo MỘT tin nhắn ${isScam ? "LỪA ĐẢO thực tế (dùng các thủ đoạn phổ biến ở Việt Nam, có dấu hiệu tinh vi)" : "HỢP LỆ, bình thường nhưng có thể khiến người ta nghi ngờ (vd. thông báo ngân hàng thật, shipper thật, người thân)"}. Dùng tên miền dạng .example và số điện thoại dạng 09xx xxx xxx (không dùng số thật). channel: sms|zalo|email|phone_call. explanation: 2–3 câu giải thích vì sao đây ${isScam ? "là lừa đảo" : "là hợp lệ"}.`,
      [{ text: "Tạo một tình huống mới, khác các ví dụ thường gặp." }],
      { type: "OBJECT", properties: { scenario: { type: "STRING" }, channel: { type: "STRING" }, explanation: { type: "STRING" } }, required: ["scenario", "channel", "explanation"] }, 0.9);
    s = value;
  } catch {
    if (isScam) {
      const { data } = await db.from("scam_types").select("example, name, signs").eq("published", true);
      const t = data?.[Math.floor(Math.random() * (data?.length || 1))];
      if (!t) throw err(503, "ai_unavailable", "Không tạo được tình huống, thử lại.");
      s = { scenario: t.example, channel: "sms", explanation: `Đây là thủ đoạn "${t.name}". Dấu hiệu: ${t.signs.slice(0, 2).join("; ")}.` };
    } else s = LEGIT[Math.floor(Math.random() * LEGIT.length)];
  }
  const { data, error } = await db.from("training_rounds").insert({ user_id: a.userId, scenario: s.scenario.slice(0, 2000), channel: s.channel.slice(0, 20), is_scam: isScam, explanation: s.explanation.slice(0, 1000) }).select("id, scenario, channel").single();
  if (error) throw error;
  return c.json(data, 201);
});

async function streakOf(userId: string) {
  const { data } = await db.from("training_rounds").select("correct").eq("user_id", userId).not("answered_at", "is", null).order("answered_at", { ascending: false }).limit(200);
  let streak = 0, best = 0, cur = 0;
  for (const r of data ?? []) { if (r.correct) streak++; else break; }
  for (const r of [...(data ?? [])].reverse()) { cur = r.correct ? cur + 1 : 0; best = Math.max(best, cur); }
  return { streak, best, answered: data?.length ?? 0, correct: (data ?? []).filter((r) => r.correct).length };
}

training.post("/v1/training/rounds/:id/answer", async (c) => {
  const a = await requireUser(c);
  const p = z.object({ is_scam: z.boolean() }).safeParse(await body(c));
  if (!p.success) throw zfail(p.error.issues);
  const { data: r } = await db.from("training_rounds").select("*").eq("id", c.req.param("id")).eq("user_id", a.userId).maybeSingle();
  if (!r) throw notFound("Không tìm thấy tình huống.");
  if (r.answered_at) throw err(409, "already_answered", "Bạn đã trả lời tình huống này.");
  const correct = r.is_scam === p.data.is_scam;
  await db.from("training_rounds").update({ answer: p.data.is_scam, correct, answered_at: new Date().toISOString() }).eq("id", r.id);
  const s = await streakOf(a.userId);
  return c.json({ correct, is_scam: r.is_scam, explanation: r.explanation, streak: s.streak });
});
training.get("/v1/me/training/stats", async (c) => {
  const a = await requireUser(c);
  const s = await streakOf(a.userId);
  return c.json({ answered: s.answered, correct: s.correct, best_streak: s.best });
});
