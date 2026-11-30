// Normalisation + indicator extraction (US-03, US-04, AC-01.8)
export type IndicatorKind = "phone" | "account" | "url" | "domain";
export interface IndicatorIn { kind: IndicatorKind; value: string; display: string; bank?: string | null }

export const stripAccents = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
export const fold = (s: string) => stripAccents(s).toLowerCase().replace(/\s+/g, " ").trim();

export function normPhone(raw: string): string | null {
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("84") && (d.length === 11 || d.length === 12)) d = "0" + d.slice(2);
  if (!/^0\d{9,10}$/.test(d)) return null;
  if (d.length === 10 && !/^0[35789]/.test(d)) return null; // VN mobile prefixes
  if (d.length === 11 && !/^02/.test(d)) return null; // landline
  return d;
}
export const displayPhone = (p: string) => p.length === 10 ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p;

export function normAccount(raw: string): string | null {
  const d = raw.replace(/[\s.-]/g, "");
  return /^\d{6,19}$/.test(d) ? d : null;
}

const SECOND_LEVEL = new Set(["com.vn", "net.vn", "org.vn", "gov.vn", "edu.vn", "ac.vn", "info.vn", "biz.vn", "name.vn", "pro.vn", "health.vn", "co.uk", "com.au", "com.sg"]);
export function registrableDomain(host: string): string {
  const parts = host.split(".");
  if (parts.length <= 2) return host;
  const last2 = parts.slice(-2).join(".");
  return SECOND_LEVEL.has(last2) ? parts.slice(-3).join(".") : last2;
}
export function normUrl(raw: string): { url: string; host: string; domain: string } | null {
  let s = raw.trim();
  if (!s || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = "https://" + s;
  try {
    const u = new URL(s);
    if (!["http:", "https:"].includes(u.protocol)) return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    if (!host.includes(".") || host.length > 253) return null;
    return { url: u.toString(), host, domain: /^\d+\.\d+\.\d+\.\d+$/.test(host) ? host : registrableDomain(host) };
  } catch {
    return null;
  }
}

const PHONE_RE = /(?:\+?84|0)(?:[\s.-]?\d){9,10}/g;
const URL_RE = /\b((?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:[a-z]{2,24}|xn--[a-z0-9-]+)(?::\d+)?(?:\/[^\s<>"')\]]*)?)/gi;
const ACC_CTX = /(stk|so tai khoan|tai khoan|tk|ngan hang|bank|chuyen khoan|ck|nhan tien|thu huong)/;
const ACC_RE = /\b\d(?:[\s.]?\d){7,18}\b/g;
const FILE_EXT = /\.(jpg|jpeg|png|gif|webp|pdf|doc|docx|xls|xlsx|txt)$/i;

export function extractIndicators(text: string): IndicatorIn[] {
  const out: IndicatorIn[] = [];
  const seen = new Set<string>();
  const push = (i: IndicatorIn) => {
    const k = i.kind + ":" + i.value;
    if (!seen.has(k) && out.length < 10) { seen.add(k); out.push(i); }
  };
  const phones = new Set<string>();
  for (const m of text.matchAll(PHONE_RE)) {
    const p = normPhone(m[0]);
    if (p) { phones.add(p); push({ kind: "phone", value: p, display: displayPhone(p) }); }
  }
  for (const m of text.matchAll(URL_RE)) {
    const raw = m[1];
    if (/@/.test(text.slice(Math.max(0, m.index! - 1), m.index!))) continue; // email domain
    if (FILE_EXT.test(raw) && !raw.includes("/")) continue;
    const n = normUrl(raw);
    if (!n) continue;
    if (!/[a-z]/.test(n.host.split(".").pop()!)) continue;
    push({ kind: "domain", value: n.domain, display: n.host });
  }
  const folded = fold(text);
  if (ACC_CTX.test(folded)) {
    for (const m of text.matchAll(ACC_RE)) {
      const a = normAccount(m[0]);
      if (!a || a.length < 8) continue;
      if (phones.has(normPhone(m[0]) ?? "")) continue;
      push({ kind: "account", value: a, display: a });
    }
  }
  return out;
}

export const maskTail = (v: string) => v.length <= 3 ? v : "•".repeat(Math.min(6, v.length - 3)) + v.slice(-3);
export function maskText(t: string): string {
  return t.replace(PHONE_RE, (m) => (normPhone(m) ? maskTail(normPhone(m)!) : m))
    .replace(ACC_RE, (m) => (m.replace(/\D/g, "").length >= 8 ? maskTail(m.replace(/\D/g, "")) : m));
}
