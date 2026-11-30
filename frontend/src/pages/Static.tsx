// SCR-12 Khẩn cấp, SCR-13/14 Thư viện, SCR-19 Thông báo, SCR-20 Khiếu nại, SCR-22 404
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertOctagon, BookOpen, Bot, FileWarning, Phone, Siren, Bell } from "lucide-react";
import { api, call, track, type S } from "../api/client";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Select, Skeleton, Textarea } from "../components/ui";
import { SEVERITY, fmtDate } from "../lib/format";
import { useAuth } from "../lib/auth";

export function Emergency() {
  const nav = useNavigate();
  const { session } = useAuth();
  useEffect(() => { track("emergency_opened"); }, []);
  const steps = [
    { t: "Gọi ngay tổng đài ngân hàng/ví", d: "Dùng số in trên thẻ hoặc trong ứng dụng chính thức để yêu cầu khoá tài khoản, phong toả giao dịch. Càng sớm càng có cơ hội giữ tiền." },
    { t: "Đổi mật khẩu, gỡ ứng dụng lạ", d: "Gỡ app vừa cài theo hướng dẫn của người lạ, thu hồi quyền trợ năng/điều khiển từ xa, đổi mật khẩu ngân hàng, email, mạng xã hội." },
    { t: "Trình báo công an", d: "Đến công an nơi gần nhất hoặc gọi 113. Mang theo bằng chứng." },
    { t: "Lưu bằng chứng", d: "Chụp màn hình tin nhắn, lịch sử cuộc gọi, biên lai chuyển tiền, số tài khoản nhận." },
    { t: "Cảnh giác lừa đảo \"lấy lại tiền\"", d: "Không ai được thu phí để lấy lại tiền bị lừa. Các \"luật sư\", \"hacker\", fanpage hỗ trợ thu hồi tiền đều là bẫy lần hai." },
    { t: "Báo cáo trên Tỉnh Táo", d: "Giúp đội vận hành cảnh báo cho người khác trước khi họ mất tiền." },
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-2xl bg-red-700 p-6 text-white"><h1 className="flex items-center gap-2 text-2xl font-extrabold"><Siren className="h-7 w-7" aria-hidden />Lỡ bị lừa rồi?</h1><p className="mt-1 text-red-50">Bình tĩnh. Làm ngay các bước dưới đây theo thứ tự.</p></div>
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={i}><Card className={`flex gap-4 p-4 ${i === 4 ? "border-red-300 bg-red-50" : ""}`}><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-900 font-bold text-white">{i + 1}</span><div><p className="font-bold">{s.t}</p><p className="text-sm text-slate-700">{s.d}</p></div></Card></li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <a href="tel:113"><Button variant="danger"><Phone className="h-4 w-4" />Gọi 113</Button></a>
        <Button variant="outline" onClick={() => session ? nav("/bao-cao") : nav("/dang-nhap?next=/bao-cao&msg=report")}><FileWarning className="h-4 w-4" />Báo cáo</Button>
        <Button variant="outline" onClick={() => nav("/hoi", { state: { prefill: "Tôi vừa lỡ chuyển tiền/đưa mã OTP cho kẻ lừa đảo, tôi cần làm gì?" } })}><Bot className="h-4 w-4" />Hỏi trợ lý</Button>
      </div>
      <p className="text-sm text-slate-600">Tra cứu thêm: <a className="underline" href="https://tinnhiemmang.vn" target="_blank" rel="noreferrer">tinnhiemmang.vn</a> · <a className="underline" href="https://apps.apple.com/vn/app/id6504554337" target="_blank" rel="noreferrer">Ứng dụng nTrust</a></p>
    </div>
  );
}

export function Library() {
  const q = useQuery({ queryKey: ["types"], queryFn: () => call(api.GET("/v1/scam-types")) });
  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><BookOpen className="h-7 w-7 text-brand-700" aria-hidden />Thư viện thủ đoạn lừa đảo</h1>
      <p className="text-slate-600">Những thủ đoạn phổ biến tại Việt Nam, tổng hợp từ cảnh báo của cơ quan chức năng và báo chí. AI của Tỉnh Táo dùng thư viện này để đối chiếu.</p>
      {q.isLoading ? <Skeleton className="h-64" /> : q.isError ? <ErrorBox message="Không tải được thư viện." onRetry={() => q.refetch()} /> : !q.data?.length ? <Empty title="Chưa có thủ đoạn nào." /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {q.data.map((t) => (
            <Link key={t.slug} to={`/thu-vien/${t.slug}`}><Card className="h-full p-4 transition hover:border-brand-600"><Badge className={SEVERITY[t.default_severity].cls}>{SEVERITY[t.default_severity].label}</Badge><p className="mt-2 font-bold">{t.name}</p><p className="mt-1 line-clamp-3 text-sm text-slate-600">{t.summary}</p></Card></Link>
          ))}
        </div>
      )}
    </div>
  );
}
export function LibraryDetail() {
  const { slug } = useParams();
  const nav = useNavigate();
  const q = useQuery({ queryKey: ["type", slug], queryFn: () => call(api.GET("/v1/scam-types/{slug}", { params: { path: { slug: slug! } } })) });
  if (q.isLoading) return <Skeleton className="h-96" />;
  if (q.isError || !q.data) return <Empty title="Không tìm thấy thủ đoạn này."><Link to="/thu-vien" className="underline">Thư viện</Link></Empty>;
  const t = q.data;
  return (
    <article className="mx-auto max-w-3xl space-y-4">
      <Link to="/thu-vien" className="text-sm text-brand-800 underline">← Thư viện</Link>
      <h1 className="text-2xl font-extrabold">{t.name}</h1><p className="text-lg text-slate-700">{t.summary}</p>
      <Card className="space-y-5 p-5">
        <section><h2 className="mb-1 font-bold">Cách kẻ gian hoạt động</h2><p className="leading-relaxed">{t.how_it_works}</p></section>
        <section><h2 className="mb-1 font-bold">Dấu hiệu nhận biết</h2><ul className="list-disc space-y-1 pl-5">{t.signs.map((s) => <li key={s}>{s}</li>)}</ul></section>
        <section><h2 className="mb-1 font-bold">Ví dụ</h2><blockquote className="rounded-xl border-l-4 border-red-300 bg-red-50 p-3 italic">{t.example}</blockquote></section>
        <section><h2 className="mb-1 font-bold">Nên làm gì</h2><ol className="list-decimal space-y-1 pl-5">{t.actions.map((s) => <li key={s}>{s}</li>)}</ol></section>
      </Card>
      <Button onClick={() => nav("/")}>Kiểm tra tin nhắn của bạn</Button>
    </article>
  );
}

export function Notifications() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["notifications"], queryFn: () => call(api.GET("/v1/me/notifications")) });
  const all = useMutation({ mutationFn: () => call(api.POST("/v1/me/notifications/read-all")), onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }) });
  const one = useMutation({ mutationFn: (id: string) => call(api.POST("/v1/me/notifications/{id}/read", { params: { path: { id } } })), onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }) });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between"><h1 className="flex items-center gap-2 text-2xl font-extrabold"><Bell className="h-6 w-6" aria-hidden />Thông báo</h1>{!!q.data?.unread && <Button size="sm" variant="outline" loading={all.isPending} onClick={() => all.mutate()}>Đánh dấu tất cả đã đọc</Button>}</div>
      {q.isLoading ? <Skeleton className="h-40" /> : q.isError ? <ErrorBox message="Không tải được thông báo." onRetry={() => q.refetch()} /> : !q.data?.items.length ? <Empty title="Không có thông báo." /> :
        q.data.items.map((n) => (
          <Card key={n.id} className={`p-4 ${n.read_at ? "" : "border-brand-600 bg-brand-50/40"}`}>
            <div className="flex items-start gap-3"><div className="flex-1"><p className="font-semibold">{n.title}</p>{n.body && <p className="text-sm text-slate-600">{n.body}</p>}<p className="mt-1 text-xs text-slate-500">{fmtDate(n.created_at)}</p></div>
              {n.link && <a href={n.link} onClick={() => !n.read_at && one.mutate(n.id)} className="text-sm font-semibold text-brand-800 underline">Xem</a>}
              {!n.read_at && <button className="text-xs text-slate-500 underline" onClick={() => one.mutate(n.id)}>Đã đọc</button>}</div>
          </Card>
        ))}
    </div>
  );
}

export function Appeal() {
  const [sp] = useSearchParams();
  const [f, setF] = useState({ kind: (sp.get("kind") === "domain" ? "url" : sp.get("kind")) ?? "phone", value: sp.get("value") ?? "", relation: "owner", explanation: "", contact_email: "" });
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const m = useMutation({ mutationFn: () => call(api.POST("/v1/appeals", { body: f as S["AppealCreate"] })), onSuccess: () => setDone(true) });
  function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.contact_email)) return setErr("Vui lòng nhập email liên hệ hợp lệ.");
    if (f.explanation.trim().length < 20) return setErr("Vui lòng giải thích rõ hơn (ít nhất 20 ký tự).");
    m.mutate();
  }
  if (done) return <Empty icon={<AlertOctagon className="h-8 w-8 text-brand-700" />} title="Yêu cầu đã được ghi nhận. Đội vận hành sẽ xem xét trong 3 ngày làm việc."><Link to="/" className="underline">Về trang chủ</Link></Empty>;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-extrabold">Khiếu nại báo cáo nhầm</h1>
      <p className="text-slate-600">Số điện thoại, số tài khoản hoặc website của bạn bị cộng đồng báo cáo nhầm? Gửi yêu cầu để đội vận hành xem xét và gỡ cảnh báo.</p>
      <Card className="p-5"><form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
          <Field label="Loại" htmlFor="k"><Select id="k" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="phone">SĐT</option><option value="account">STK</option><option value="url">Website</option></Select></Field>
          <Field label="Giá trị" htmlFor="v"><Input id="v" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
        </div>
        <Field label="Quan hệ của bạn" htmlFor="rel"><Select id="rel" value={f.relation} onChange={(e) => setF({ ...f, relation: e.target.value })}><option value="owner">Đây là số/tài khoản/website của tôi</option><option value="representative">Tôi đại diện cho chủ sở hữu</option><option value="other">Khác</option></Select></Field>
        <Field label="Giải thích" htmlFor="ex"><Textarea id="ex" rows={4} value={f.explanation} onChange={(e) => setF({ ...f, explanation: e.target.value })} /></Field>
        <Field label="Email liên hệ" htmlFor="em"><Input id="em" type="email" value={f.contact_email} onChange={(e) => setF({ ...f, contact_email: e.target.value })} /></Field>
        {(err || m.error) && <ErrorBox message={err ?? m.error!.message} />}
        <Button type="submit" loading={m.isPending}>{m.isPending ? "Đang gửi…" : "Gửi"}</Button>
      </form></Card>
    </div>
  );
}

export function NotFound() {
  return <Empty icon={<AlertOctagon className="h-10 w-10 text-slate-400" />} title="Không tìm thấy trang."><Link to="/"><Button>Về trang chủ</Button></Link></Empty>;
}
