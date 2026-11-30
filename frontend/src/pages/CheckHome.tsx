// SCR-01 Kiểm tra (home) — critical path to the aha (Step 09 §1)
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bot, ImageUp, Link2, MessageSquareText, Siren, Wallet, Sparkles, ShieldCheck, Megaphone } from "lucide-react";
import { api, call, ApiProblem, type S } from "../api/client";
import { Button, Card, Field, Input, Select, Tabs, Textarea, ErrorBox } from "../components/ui";
import { SEVERITY } from "../lib/format";

const SAMPLES = [
  { label: "SMS ngân hàng", text: "[VCB] Tai khoan cua Quy khach se bi tam khoa do chua cap nhat sinh trac hoc. Vui long xac thuc tai https://vcb-xacthuc.example trong 24h de tranh bi phong toa." },
  { label: "Cuộc gọi \"công an\"", text: "Tôi là cán bộ công an quận, anh có liên quan đường dây rửa tiền. Anh phải chuyển toàn bộ tiền vào tài khoản tạm giữ 0123456789 để xác minh, tuyệt đối không nói với gia đình, nếu không sẽ bị khởi tố." },
  { label: "Tin nhắn bình thường", text: "Mẹ ơi tối nay con về muộn một chút nhé, con đi học thêm đến 9h. Mẹ cứ ăn cơm trước đi ạ." },
];

type Tab = "text" | "image" | "indicator";

export async function fileToB64(file: File): Promise<{ b64: string; mime: "image/png" | "image/jpeg" | "image/webp" }> {
  const img = await createImageBitmap(file);
  const max = 1600;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  if (scale === 1 && file.size < 1.5 * 1024 * 1024) {
    const buf = new Uint8Array(await file.arrayBuffer());
    let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { b64: btoa(s), mime: file.type as "image/png" };
  }
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return { b64: c.toDataURL("image/jpeg", 0.85).split(",")[1], mime: "image/jpeg" };
}

export default function CheckHome() {
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [ikind, setIkind] = useState<"url" | "phone" | "account">("url");
  const [ival, setIval] = useState("");
  const [bank, setBank] = useState("");
  const [fieldErr, setFieldErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const campaigns = useQuery({ queryKey: ["campaigns", 1], queryFn: () => call(api.GET("/v1/campaigns", { params: { query: { page: 1 } } })) });

  const m = useMutation({
    mutationFn: async (): Promise<S["Check"]> => {
      if (tab === "text") return call(api.POST("/v1/checks", { body: { kind: "text", content: text } }));
      if (tab === "image") { const { b64, mime } = await fileToB64(file!); return call(api.POST("/v1/checks", { body: { kind: "image", image_base64: b64, image_mime: mime } })); }
      return call(api.POST("/v1/checks", { body: { kind: ikind, content: ival, bank: ikind === "account" && bank ? bank : undefined } }));
    },
    onSuccess: (d) => nav(`/r/${d.id}`, { state: d }),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErr(null);
    if (tab === "text" && text.trim().length < 10) return setFieldErr("Hãy dán nội dung đầy đủ hơn (ít nhất 10 ký tự).");
    if (tab === "image" && !file) return setFieldErr("Chọn một ảnh chụp màn hình.");
    if (tab === "indicator") {
      const v = ival.trim();
      if (ikind === "phone" && !/^(\+?84|0)\d{9,10}$/.test(v.replace(/[\s.-]/g, ""))) return setFieldErr("Số điện thoại không hợp lệ");
      if (ikind === "account" && !/^\d{6,19}$/.test(v.replace(/[\s.-]/g, ""))) return setFieldErr("Số tài khoản chỉ gồm 6–19 chữ số");
      if (ikind === "url" && (!v || /\s/.test(v) || !v.includes("."))) return setFieldErr("Đường link không hợp lệ");
    }
    m.mutate();
  }
  function pick(f: File | undefined) {
    setFieldErr(null);
    if (!f) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(f.type) || f.size > 4 * 1024 * 1024) { setFile(null); setPreview(null); return setFieldErr("Chỉ nhận ảnh PNG, JPG, WebP dưới 4 MB."); }
    setFile(f); setPreview(URL.createObjectURL(f));
  }
  const err = m.error as ApiProblem | null;

  return (
    <div className="space-y-10">
      <section className="grid items-start gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-4 pt-2">
          <p className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-800"><Sparkles className="h-4 w-4" aria-hidden />Trợ lý AI chống lừa đảo</p>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">Hỏi trước khi <span className="text-brand-700">chuyển tiền.</span></h1>
          <p className="max-w-xl text-lg text-slate-600">Dán tin nhắn, ảnh chụp màn hình, đường link, số điện thoại hay số tài khoản bạn nghi ngờ. Trong vài giây, Tỉnh Táo chỉ ra <b>dấu hiệu lừa đảo</b> và <b>việc cần làm ngay</b> — không cần đăng ký.</p>
          <ul className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
            <li className="flex gap-2"><ShieldCheck className="h-5 w-5 text-brand-700" aria-hidden />Đọc được cả chiêu lừa mới chưa ai báo cáo</li>
            <li className="flex gap-2"><ShieldCheck className="h-5 w-5 text-brand-700" aria-hidden />Trích dẫn đúng câu chữ đáng ngờ</li>
            <li className="flex gap-2"><ShieldCheck className="h-5 w-5 text-brand-700" aria-hidden />Đối chiếu dữ liệu cảnh báo cộng đồng</li>
            <li className="flex gap-2"><ShieldCheck className="h-5 w-5 text-brand-700" aria-hidden />Hướng dẫn kênh chính thức để xác minh</li>
          </ul>
        </div>
        <Card className="p-4 sm:p-5">
          <form onSubmit={submit} className="space-y-4" aria-label="Kiểm tra nội dung">
            <Tabs label="Loại nội dung" value={tab} onChange={(v) => { setTab(v); setFieldErr(null); }} items={[
              { value: "text", label: <span className="inline-flex items-center gap-1.5"><MessageSquareText className="h-4 w-4" />Tin nhắn</span> },
              { value: "image", label: <span className="inline-flex items-center gap-1.5"><ImageUp className="h-4 w-4" />Ảnh chụp</span> },
              { value: "indicator", label: <span className="inline-flex items-center gap-1.5"><Link2 className="h-4 w-4" />Link / SĐT / STK</span> },
            ]} />
            {tab === "text" && (
              <>
                <label htmlFor="content" className="sr-only">Nội dung cần kiểm tra</label>
                <Textarea id="content" rows={7} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)}
                  placeholder="Dán tin nhắn, nội dung cuộc gọi, hoặc yêu cầu chuyển tiền bạn nghi ngờ…" />
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-slate-500">Thử mẫu:</span>
                  {SAMPLES.map((s) => <button type="button" key={s.label} onClick={() => setText(s.text)} className="rounded-full border border-slate-300 px-3 py-1 hover:bg-slate-50">{s.label}</button>)}
                  <span className="ml-auto text-xs text-slate-500">{text.length}/5000</span>
                </div>
              </>
            )}
            {tab === "image" && (
              <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
                className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                {preview ? <img src={preview} alt="Ảnh đã chọn" className="max-h-56 rounded-lg" /> : <ImageUp className="h-10 w-10 text-slate-400" aria-hidden />}
                <p className="text-sm text-slate-600">Kéo thả ảnh chụp màn hình tin nhắn Zalo, Messenger, SMS… (PNG, JPG, WebP dưới 4 MB)</p>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="file" onChange={(e) => pick(e.target.files?.[0])} />
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>{file ? "Chọn ảnh khác" : "Chọn ảnh"}</Button>
                <p className="text-xs text-slate-500">Ảnh không được lưu lại — chỉ phần chữ đọc được được dùng để đánh giá.</p>
              </div>
            )}
            {tab === "indicator" && (
              <div className="space-y-3">
                <Field label="Loại" htmlFor="ikind">
                  <Select id="ikind" value={ikind} onChange={(e) => { setIkind(e.target.value as typeof ikind); setFieldErr(null); }}>
                    <option value="url">Đường link / website</option><option value="phone">Số điện thoại</option><option value="account">Số tài khoản ngân hàng</option>
                  </Select>
                </Field>
                <Field label={ikind === "url" ? "Đường link" : ikind === "phone" ? "Số điện thoại" : "Số tài khoản"} htmlFor="ival">
                  <Input id="ival" value={ival} onChange={(e) => setIval(e.target.value)} inputMode={ikind === "url" ? "url" : "numeric"}
                    placeholder={ikind === "url" ? "vd. vcb-xacthuc.example/login" : ikind === "phone" ? "vd. 0912 345 678" : "vd. 0123456789"} />
                </Field>
                {ikind === "account" && <Field label="Ngân hàng (không bắt buộc)" htmlFor="bank"><Input id="bank" value={bank} onChange={(e) => setBank(e.target.value)} placeholder="vd. Vietcombank" /></Field>}
              </div>
            )}
            {fieldErr && <p role="alert" className="text-sm text-red-700">{fieldErr}</p>}
            {err && <ErrorBox message={err.status === 0 ? "Không kết nối được máy chủ. Thử lại?" : err.message} onRetry={err.status === 0 ? () => m.mutate() : undefined} />}
            <Button type="submit" size="lg" className="w-full" loading={m.isPending}>{m.isPending ? "Đang phân tích…" : tab === "image" ? "Kiểm tra ảnh" : "Kiểm tra ngay"}</Button>
            {m.isPending && <p aria-live="polite" className="text-center text-sm text-slate-500">Đọc nội dung → Đối chiếu dấu hiệu → AI đánh giá</p>}
          </form>
        </Card>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { to: "/chuyen-tien", icon: Wallet, t: "Sắp chuyển tiền?", d: "Nhập người nhận, số tiền và lý do — AI đánh giá trước khi bạn bấm chuyển." },
          { to: "/hoi", icon: Bot, t: "Đang nghe một cuộc gọi lạ?", d: "Kể cho trợ lý — trợ lý tra cứu, soạn báo cáo và tin nhắn cảnh báo người thân giúp bạn." },
          { to: "/khan-cap", icon: Siren, t: "Lỡ bị lừa rồi?", d: "Các bước khẩn cấp để giữ tiền và tránh bị lừa lần hai." },
        ].map((x) => (
          <Link key={x.to} to={x.to} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-600">
            <x.icon className="h-7 w-7 text-brand-700" aria-hidden /><p className="mt-3 font-bold group-hover:text-brand-800">{x.t}</p><p className="mt-1 text-sm text-slate-600">{x.d}</p>
          </Link>
        ))}
      </section>

      {!!campaigns.data?.items.length && (
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-xl font-bold"><Megaphone className="h-5 w-5 text-red-600" aria-hidden />Cảnh báo mới nhất</h2><Link to="/canh-bao" className="text-sm font-semibold text-brand-800">Xem tất cả</Link></div>
          <div className="grid gap-3 md:grid-cols-2">
            {campaigns.data.items.slice(0, 2).map((c) => (
              <Link key={c.id} to={`/canh-bao/${c.id}`} className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-red-300">
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${SEVERITY[c.severity].cls}`}>{SEVERITY[c.severity].label}</span>
                <p className="mt-2 font-bold">{c.title}</p><p className="mt-1 line-clamp-2 text-sm text-slate-600">{c.warning}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl bg-brand-900 p-6 text-brand-50 sm:p-8">
        <h2 className="text-xl font-bold text-white">Tỉnh Táo hoạt động thế nào?</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          <li><b className="text-white">1. AI đọc nội dung</b><p className="text-sm">Mô hình Gemini đọc tin nhắn hoặc ảnh, đối chiếu thư viện thủ đoạn lừa đảo phổ biến tại Việt Nam.</p></li>
          <li><b className="text-white">2. Đối chiếu dấu hiệu</b><p className="text-sm">Bộ quy tắc tự động và dữ liệu báo cáo cộng đồng (đã được đội vận hành xác minh) bổ sung cho AI.</p></li>
          <li><b className="text-white">3. Bạn quyết định</b><p className="text-sm">Bạn nhận mức rủi ro, lý do cụ thể và việc nên làm. Báo cáo của bạn giúp cảnh báo người khác.</p></li>
        </ol>
      </section>
    </div>
  );
}
