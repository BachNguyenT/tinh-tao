// SCR-15a–d (US-13) + SCR-18 Tài khoản (US-20–US-22)
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, KeyRound, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { api, call } from "../api/client";
import { useAuth } from "../lib/auth";
import { Button, Card, Dialog, ErrorBox, Field, Input, toast } from "../components/ui";
import { fmtDate } from "../lib/format";
import { SITE_URL, API_URL } from "../lib/env";
import { deviceId } from "../lib/device";

export const CONSENT_VERSION = "2026-11-30";
const authMsg = (m: string) => /invalid login/i.test(m) ? "Email hoặc mật khẩu không đúng." : /already registered|already been registered|exists/i.test(m) ? "Email đã được sử dụng." : /password/i.test(m) && /6|8|short|weak/i.test(m) ? "Mật khẩu cần ít nhất 8 ký tự." : /rate|too many/i.test(m) ? "Bạn thao tác quá nhanh, vui lòng thử lại sau." : "Đã có lỗi xảy ra. Vui lòng thử lại.";

function AuthShell({ title, children, foot }: { title: string; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md space-y-4 pt-4">
      <h1 className="text-center text-2xl font-extrabold">{title}</h1>
      <Card className="p-6">{children}</Card>
      {foot && <div className="text-center text-sm text-slate-600">{foot}</div>}
    </div>
  );
}
async function afterLogin() { await call(api.POST("/v1/me/claim-device")).catch(() => {}); }

export function SignIn() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { session } = useAuth();
  const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const next = sp.get("next") || "/";
  if (session && !busy) return <Navigate to={next} replace />;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error) { setBusy(false); return setErr(authMsg(error.message)); }
    await afterLogin(); setBusy(false); nav(next, { replace: true });
  }
  return (
    <AuthShell title="Đăng nhập" foot={<>Chưa có tài khoản? <Link to={`/dang-ky?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-800 underline">Đăng ký</Link></>}>
      {sp.get("msg") === "report" && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Đăng nhập để gửi báo cáo và theo dõi kết quả.</p>}
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Mật khẩu" htmlFor="pw"><Input id="pw" type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        {err && <ErrorBox message={err} />}
        <Button type="submit" className="w-full" loading={busy}>{busy ? "Đang xử lý…" : "Đăng nhập"}</Button>
        <Link to="/quen-mat-khau" className="block text-center text-sm text-slate-600 underline">Quên mật khẩu?</Link>
      </form>
    </AuthShell>
  );
}

export function SignUp() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", pw: "", terms: false, privacy: false });
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const ok = f.terms && f.privacy;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (f.pw.length < 8) return setErr("Mật khẩu cần ít nhất 8 ký tự.");
    if (!f.name.trim()) return setErr("Nhập tên hiển thị.");
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.pw, options: { data: { display_name: f.name.trim().slice(0, 60), consent_version: CONSENT_VERSION } } });
    if (error) { setBusy(false); return setErr(authMsg(error.message)); }
    if (!data.session) { setBusy(false); return setErr("Đã tạo tài khoản. Vui lòng đăng nhập."); }
    await afterLogin(); setBusy(false); toast.ok("Chào mừng bạn đến với Tỉnh Táo!"); nav(sp.get("next") || "/", { replace: true });
  }
  return (
    <AuthShell title="Tạo tài khoản" foot={<>Đã có tài khoản? <Link to="/dang-nhap" className="font-semibold text-brand-800 underline">Đăng nhập</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Tên hiển thị" htmlFor="name"><Input id="name" maxLength={60} required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Mật khẩu" htmlFor="pw" hint="Ít nhất 8 ký tự"><Input id="pw" type="password" autoComplete="new-password" required value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4" checked={f.terms} onChange={(e) => setF({ ...f, terms: e.target.checked })} />Tôi đồng ý với <Link to="/dieu-khoan" target="_blank" className="underline">Điều khoản sử dụng</Link></label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4" checked={f.privacy} onChange={(e) => setF({ ...f, privacy: e.target.checked })} />Tôi đồng ý với <Link to="/quyen-rieng-tu" target="_blank" className="underline">Chính sách quyền riêng tư</Link>, bao gồm việc xử lý nội dung bằng AI (Google Gemini) và lưu trữ tại Singapore</label>
        {!ok && <p className="text-xs text-slate-500">Bạn cần đồng ý với Điều khoản và Chính sách quyền riêng tư.</p>}
        {err && <ErrorBox message={err} />}
        <Button type="submit" className="w-full" disabled={!ok} loading={busy}>{busy ? "Đang xử lý…" : "Đăng ký"}</Button>
      </form>
    </AuthShell>
  );
}

export function Forgot() {
  const [email, setEmail] = useState(""); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${SITE_URL}/#/dat-lai-mat-khau` });
    setBusy(false); setSent(true);
  }
  return (
    <AuthShell title="Quên mật khẩu" foot={<Link to="/dang-nhap" className="underline">Quay lại đăng nhập</Link>}>
      {sent ? <p role="status">Nếu email tồn tại, chúng tôi đã gửi liên kết đặt lại mật khẩu.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email" htmlFor="email"><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Button type="submit" className="w-full" loading={busy}>Gửi liên kết</Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  const nav = useNavigate();
  const [pw, setPw] = useState(""); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    // Recovery tokens arrive in the URL fragment after "#/dat-lai-mat-khau#access_token=…"
    const h = window.location.hash; const i = h.indexOf("access_token=");
    if (i > -1) { const p = new URLSearchParams(h.slice(i)); const at = p.get("access_token"), rt = p.get("refresh_token"); if (at && rt) supabase.auth.setSession({ access_token: at, refresh_token: rt }); }
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (pw.length < 8) return setErr("Mật khẩu cần ít nhất 8 ký tự.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr("Liên kết đã hết hạn. Vui lòng yêu cầu lại.");
    toast.ok("Đã đặt lại mật khẩu."); nav("/");
  }
  return (
    <AuthShell title="Đặt lại mật khẩu">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Mật khẩu mới" htmlFor="pw"><Input id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        {err && <ErrorBox message={err} />}
        <Button type="submit" className="w-full" loading={busy}>Lưu mật khẩu</Button>
      </form>
    </AuthShell>
  );
}

export function Account() {
  const { me, signOut } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [name, setName] = useState(me?.display_name ?? "");
  const [pw, setPw] = useState("");
  const [del, setDel] = useState(false); const [confirm, setConfirm] = useState("");
  useEffect(() => { if (me) setName(me.display_name); }, [me]);
  const save = useMutation({ mutationFn: () => call(api.PATCH("/v1/me", { body: { display_name: name.trim() } })), onSuccess: () => { toast.ok("Đã lưu."); qc.invalidateQueries({ queryKey: ["me"] }); }, onError: (e) => toast.err(e.message || "Không lưu được thay đổi.") });
  const pwm = useMutation({ mutationFn: async () => { if (pw.length < 8) throw new Error("Mật khẩu cần ít nhất 8 ký tự."); const { error } = await supabase.auth.updateUser({ password: pw }); if (error) throw new Error("Không lưu được thay đổi."); }, onSuccess: () => { setPw(""); toast.ok("Đã đổi mật khẩu."); }, onError: (e) => toast.err(e.message) });
  const rm = useMutation({ mutationFn: () => call(api.DELETE("/v1/me")), onSuccess: async () => { toast.ok("Đã xoá tài khoản."); await signOut(); nav("/"); } });
  async function exportData() {
    const { data } = await supabase.auth.getSession();
    const r = await fetch(`${API_URL}/v1/me/export`, { headers: { authorization: `Bearer ${data.session?.access_token}`, "x-device-id": deviceId() } });
    if (!r.ok) return toast.err("Không tải được dữ liệu.");
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a"); a.href = url; a.download = "tinh-tao-du-lieu-cua-toi.json"; a.click(); URL.revokeObjectURL(url);
  }
  if (!me) return null;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold">Tài khoản</h1>
      <Card className="space-y-4 p-5">
        <p className="text-sm text-slate-600">Email: <b>{me.email}</b> · Vai trò: <b>{me.role === "admin" ? "Quản trị viên" : me.role === "analyst" ? "Chuyên viên vận hành" : "Người dùng"}</b> · Tham gia {fmtDate(me.created_at)}</p>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="flex items-end gap-2">
          <div className="flex-1"><Field label="Tên hiển thị" htmlFor="dn"><Input id="dn" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field></div>
          <Button type="submit" loading={save.isPending}>Lưu</Button>
        </form>
        {me.trial ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Đây là tài khoản dùng thử dùng chung. Để thử đổi mật khẩu hoặc xoá tài khoản, hãy <Link to="/dang-ky" className="font-semibold underline">tự đăng ký tài khoản riêng</Link>.</p> : (
        <form onSubmit={(e) => { e.preventDefault(); pwm.mutate(); }} className="flex items-end gap-2">
          <div className="flex-1"><Field label="Mật khẩu mới" htmlFor="npw"><Input id="npw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field></div>
          <Button type="submit" variant="outline" loading={pwm.isPending}><KeyRound className="h-4 w-4" />Đổi</Button>
        </form>)}
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-bold">Dữ liệu của bạn</h2>
        <p className="text-sm text-slate-600">Theo Luật Bảo vệ dữ liệu cá nhân, bạn có quyền tải về và xoá dữ liệu của mình bất kỳ lúc nào.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportData}><Download className="h-4 w-4" />Tải dữ liệu của tôi</Button>
          {!me.trial && <Button variant="danger" onClick={() => setDel(true)}><Trash2 className="h-4 w-4" />Xoá tài khoản</Button>}
        </div>
      </Card>
      <Dialog open={del} onClose={() => setDel(false)} title="Xoá tài khoản?">
        <p className="mb-3 text-sm text-slate-600">Tài khoản, lịch sử kiểm tra, cuộc trò chuyện và thông báo sẽ bị xoá vĩnh viễn. Báo cáo lừa đảo bạn đã gửi được giữ lại ở dạng ẩn danh để bảo vệ cộng đồng.</p>
        <Field label='Nhập "XOÁ" để xác nhận' htmlFor="cf"><Input id="cf" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        {rm.error && <div className="mt-3"><ErrorBox message={rm.error.message} /></div>}
        <div className="mt-4 flex gap-2"><Button variant="danger" disabled={confirm !== "XOÁ"} loading={rm.isPending} onClick={() => rm.mutate()}>Xoá vĩnh viễn</Button><Button variant="ghost" onClick={() => setDel(false)}>Huỷ</Button></div>
      </Dialog>
    </div>
  );
}
