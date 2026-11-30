import type { Level } from "../api/client";
export const LEVEL: Record<Level, { label: string; cls: string; ring: string; bg: string; dot: string }> = {
  safe: { label: "An toàn", cls: "bg-emerald-100 text-emerald-800", ring: "border-emerald-300", bg: "bg-emerald-50", dot: "bg-emerald-500" },
  caution: { label: "Cần thận trọng", cls: "bg-amber-100 text-amber-900", ring: "border-amber-300", bg: "bg-amber-50", dot: "bg-amber-500" },
  danger: { label: "Nguy hiểm", cls: "bg-orange-100 text-orange-900", ring: "border-orange-400", bg: "bg-orange-50", dot: "bg-orange-500" },
  scam: { label: "Lừa đảo", cls: "bg-red-100 text-red-800", ring: "border-red-400", bg: "bg-red-50", dot: "bg-red-600" },
  unknown: { label: "Chưa rõ", cls: "bg-slate-200 text-slate-700", ring: "border-slate-300", bg: "bg-slate-50", dot: "bg-slate-400" },
};
export const SEVERITY: Record<string, { label: string; cls: string }> = {
  low: { label: "Thấp", cls: "bg-slate-100 text-slate-700" }, medium: { label: "Trung bình", cls: "bg-amber-100 text-amber-900" },
  high: { label: "Cao", cls: "bg-orange-100 text-orange-900" }, critical: { label: "Nghiêm trọng", cls: "bg-red-100 text-red-800" },
};
export const REPORT_STATUS: Record<string, { label: string; cls: string }> = {
  received: { label: "Đã nhận", cls: "bg-slate-100 text-slate-700" }, in_review: { label: "Đang xem xét", cls: "bg-sky-100 text-sky-800" },
  confirmed: { label: "Đã xác nhận", cls: "bg-red-100 text-red-800" }, rejected: { label: "Không đủ căn cứ", cls: "bg-slate-200 text-slate-600" },
};
export const IND_STATUS: Record<string, { label: string; cls: string }> = {
  none: { label: "Chưa có báo cáo", cls: "bg-slate-100 text-slate-700" }, reported: { label: "Đã có báo cáo", cls: "bg-amber-100 text-amber-900" },
  confirmed: { label: "Đã xác nhận lừa đảo", cls: "bg-red-100 text-red-800" }, cleared: { label: "Đã được gỡ cảnh báo", cls: "bg-emerald-100 text-emerald-800" },
};
export const CHANNEL: Record<string, string> = { phone_call: "Cuộc gọi", sms: "Tin nhắn SMS", zalo: "Zalo", facebook: "Facebook", website: "Website", email: "Email", other: "Khác" };
export const KIND: Record<string, string> = { text: "Tin nhắn", image: "Ảnh chụp", url: "Đường link", phone: "Số điện thoại", account: "Số tài khoản", transfer: "Chuyển tiền" };
export const fmtDate = (s?: string | null) => (s ? new Date(s).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "—");
export const fmtDay = (s?: string | null) => (s ? new Date(s).toLocaleDateString("vi-VN") : "—");
export const fmtVnd = (n?: number | null) => (n == null ? "—" : n.toLocaleString("vi-VN") + " đ");
