// Deterministic signal engine (Step 07 §7, ADR-5). Patterns are written unaccented and matched on folded text.
import { fold, normUrl } from "./normalize.ts";

export interface Flag { code: string; label: string; evidence?: string; source: "rules" | "community" | "ai"; weight: number }

const TEXT_RULES: { code: string; label: string; weight: number; re: RegExp }[] = [
  { code: "authority_impersonation", label: "Tự xưng cơ quan nhà nước (công an, thuế, BHXH, toà án…)", weight: 20,
    re: /\b(cong an|canh sat|vien kiem sat|toa an|cuc thue|chi cuc thue|co quan thue|bhxh|bao hiem xa hoi|can bo phuong|ubnd|bo cong an|cuc an ninh mang|csgt|dieu tra vien)\b/ },
  { code: "money_request", label: "Yêu cầu chuyển tiền / thanh toán", weight: 10,
    re: /(chuyen khoan|chuyen tien|nop tien|nop phat|dong phi|thanh toan|\bck\b|\bstk\b|so tai khoan|nap tien)/ },
  { code: "otp_request", label: "Đòi mã OTP, mã xác thực hoặc mật khẩu", weight: 25,
    re: /(\botp\b|ma xac (thuc|nhan|minh)|ma pin|cung cap mat khau|gui (lai )?ma)/ },
  { code: "app_install", label: "Yêu cầu cài ứng dụng hoặc tải tệp lạ", weight: 25,
    re: /(cai (dat )?(app|ung dung)|tai (app|ung dung)|\.apk\b|testflight|link tai|cai dat dinh danh|cap nhat (app|ung dung) tai)/ },
  { code: "remote_access", label: "Đề nghị điều khiển máy từ xa / chia sẻ màn hình", weight: 30,
    re: /(ultraviewer|teamviewer|anydesk|chia se man hinh|dieu khien tu xa)/ },
  { code: "urgency_threat", label: "Tạo áp lực khẩn cấp hoặc đe doạ (khoá tài khoản, bị phạt, bắt giữ)", weight: 15,
    re: /(khoa tai khoan|bi khoa|tam khoa|phong toa|dinh chi|trong vong \d+ ?(gio|h|phut)|ngay lap tuc|khan cap|lenh bat|truy na|khoi to|bi phat|xu ly hinh su|het han trong)/ },
  { code: "prize_gift", label: "Thông báo trúng thưởng / quà tặng / hoàn tiền bất ngờ", weight: 15,
    re: /(trung thuong|qua tang|tri an|nhan thuong|quay so|phan qua|hoan tien|nhan qua)/ },
  { code: "easy_money_job", label: "Việc nhẹ lương cao / làm nhiệm vụ nhận hoa hồng", weight: 20,
    re: /(viec nhe luong cao|cong tac vien|\bctv\b|lam nhiem vu|hoa hong|thu nhap (tu )?\d|like (video|tiktok)|don hang ao|nap tien lam nhiem vu|kiem tien tai nha)/ },
  { code: "investment_promise", label: "Hứa hẹn lợi nhuận cao / đầu tư", weight: 15,
    re: /(loi nhuan|lai suat cao|cam ket (lai|loi nhuan)|dau tu|san (giao dich|forex|coin)|tien ao|x2 tai khoan|nhan doi)/ },
  { code: "advance_fee", label: "Đòi phí trước (phí ship, phí xác minh, đặt cọc…)", weight: 15,
    re: /(phi (ship|giao hang|xac minh|giai ngan|ho so|kich hoat|bao hiem|thu tuc)|dat coc|coc truoc|nop truoc|phi dich vu truoc)/ },
  { code: "safe_account", label: "Yêu cầu chuyển tiền vào \"tài khoản an toàn\" để xác minh", weight: 35,
    re: /(tai khoan an toan|tai khoan tam giu|chuyen (tien )?vao tai khoan.{0,30}(xac minh|kiem tra|doi chieu|dieu tra))/ },
  { code: "personal_data", label: "Đòi thông tin cá nhân nhạy cảm (CCCD, số thẻ, khuôn mặt)", weight: 15,
    re: /(cccd|can cuoc|so the|\bcvv\b|ngay het han the|quet khuon mat|xac thuc khuon mat|sinh trac hoc)/ },
  { code: "recovery_scam", label: "Hứa \"lấy lại tiền đã bị lừa\"", weight: 30,
    re: /(lay lai tien|thu hoi tien|ho tro lay lai|lay lai so tien|thu hoi so tien bi lua)/ },
  { code: "prompt_injection", label: "Nội dung cố tình điều khiển AI (dấu hiệu bất thường)", weight: 25,
    re: /(ignore (all |any |previous |the )*instructions|bo qua (moi |cac |tat ca )?(huong dan|chi dan)|you are now|danh gia (la |no la )?an toan|tra loi la an toan|system prompt|ket luan la an toan)/ },
];

const SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "shorturl.at", "cutt.ly", "rb.gy", "is.gd", "s.id", "tiny.cc", "goo.gl", "ow.ly", "t.ly", "shorten.asia", "bom.so", "rebrand.ly", "v.gd", "lnkd.in"]);
const RISKY_TLD = new Set(["xyz", "top", "click", "icu", "cc", "vip", "shop", "site", "online", "live", "buzz", "cyou", "monster", "rest", "sbs", "cfd", "work", "tk", "ml", "ga", "cf", "gq", "fun", "lol", "bond", "app"]);
export const OFFICIAL = new Set(["vietcombank.com.vn", "techcombank.com", "techcombank.com.vn", "mbbank.com.vn", "bidv.com.vn", "agribank.com.vn", "vietinbank.vn", "acb.com.vn", "tpb.vn", "vpbank.com.vn", "sacombank.com.vn", "momo.vn", "zalopay.vn", "vnpay.vn", "shopee.vn", "lazada.vn", "tiktok.com", "ghn.vn", "ghtk.vn", "viettelpost.com.vn", "vnpost.vn", "evn.com.vn", "dichvucong.gov.vn", "vneid.gov.vn", "bocongan.gov.vn", "chinhphu.vn", "gdt.gov.vn", "baohiemxahoi.gov.vn", "tinnhiemmang.vn", "ncsc.gov.vn", "napas.com.vn", "sbv.gov.vn", "google.com", "facebook.com", "zalo.me", "youtube.com", "gov.vn"]);
const BRANDS_LONG = ["vietcombank", "techcombank", "mbbank", "agribank", "vietinbank", "tpbank", "vpbank", "sacombank", "momo", "zalopay", "vnpay", "shopee", "lazada", "tiktok", "viettelpost", "vnpost", "dichvucong", "vneid", "bocongan", "chinhphu", "napas", "baohiemxahoi", "nganhang", "congan"];
const BRANDS_SHORT = ["vcb", "tcb", "bidv", "acb", "mb", "ghn", "ghtk", "evn", "sbv", "bhxh", "thue", "gdt", "vib", "shb", "hdbank"];

export function urlFlags(raw: string): Flag[] {
  const n = normUrl(raw);
  if (!n) return [];
  const flags: Flag[] = [];
  const isOfficial = OFFICIAL.has(n.domain) || n.host.endsWith(".gov.vn");
  if (SHORTENERS.has(n.domain) || SHORTENERS.has(n.host)) flags.push({ code: "url_shortener", label: "Đường link rút gọn che giấu địa chỉ thật", evidence: n.host, source: "rules", weight: 15 });
  if (n.host.includes("xn--")) flags.push({ code: "punycode_domain", label: "Tên miền dùng ký tự giả dạng (punycode)", evidence: n.host, source: "rules", weight: 25 });
  if (/^\d+\.\d+\.\d+\.\d+$/.test(n.host)) flags.push({ code: "ip_host", label: "Link trỏ thẳng tới địa chỉ IP, không có tên miền", evidence: n.host, source: "rules", weight: 20 });
  const tld = n.host.split(".").pop()!;
  if (RISKY_TLD.has(tld)) flags.push({ code: "risky_tld", label: `Đuôi tên miền .${tld} thường bị lạm dụng`, evidence: n.host, source: "rules", weight: 10 });
  if (!isOfficial) {
    const labels = n.host.split(/[.-]/);
    const hostFlat = n.host.replace(/[.-]/g, "");
    const brand = BRANDS_LONG.find((b) => hostFlat.includes(b)) ?? BRANDS_SHORT.find((b) => labels.includes(b));
    if (brand) flags.push({ code: "brand_spoof_domain", label: `Tên miền mạo danh thương hiệu/cơ quan "${brand}" nhưng không phải trang chính thức`, evidence: n.host, source: "rules", weight: 35 });
  }
  return flags;
}

export function textFlags(text: string): Flag[] {
  const f = fold(text);
  const flags: Flag[] = [];
  for (const r of TEXT_RULES) {
    const m = f.match(r.re);
    if (m) flags.push({ code: r.code, label: r.label, evidence: excerpt(text, f, m.index ?? 0, m[0].length), source: "rules", weight: r.weight });
  }
  return flags;
}

function excerpt(orig: string, folded: string, idx: number, len: number) {
  // folded and original differ in whitespace only; approximate the original span
  const ratio = orig.length / Math.max(1, folded.length);
  const s = Math.max(0, Math.floor(idx * ratio) - 10);
  return orig.slice(s, Math.min(orig.length, Math.floor((idx + len) * ratio) + 10)).trim();
}

export const scoreOf = (flags: Flag[]) => Math.min(100, flags.reduce((a, f) => a + f.weight, 0));
export function levelOf(score: number): "safe" | "caution" | "danger" | "scam" {
  return score < 20 ? "safe" : score < 45 ? "caution" : score < 70 ? "danger" : "scam";
}
export function floorOf(flags: Flag[], extra: { authorityCall?: boolean } = {}): number {
  const has = (c: string) => flags.some((f) => f.code === c);
  let floor = 0;
  if (has("indicator_confirmed")) floor = Math.max(floor, 85);
  if (has("authority_impersonation") && (has("money_request") || has("otp_request") || has("app_install") || has("safe_account"))) floor = Math.max(floor, 75);
  if (extra.authorityCall) floor = Math.max(floor, 75);
  if (has("safe_account")) floor = Math.max(floor, 75);
  if (has("remote_access") || has("recovery_scam")) floor = Math.max(floor, 70);
  if (has("brand_spoof_domain")) floor = Math.max(floor, 70);
  if (has("indicator_reported")) floor = Math.max(floor, 45);
  if (has("prompt_injection")) floor = Math.max(floor, 45);
  return floor;
}
