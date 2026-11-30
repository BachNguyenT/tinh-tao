// SCR-05 Hỏi Tỉnh Táo (US-08)
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Copy, Send, Siren, User, Plus } from "lucide-react";
import { api, call, track, type S } from "../api/client";
import { Button, Card, Textarea, toast, cn, Badge } from "../components/ui";
import { LevelBadge } from "../components/Verdict";
import { IND_STATUS } from "../lib/format";
import { useAuth } from "../lib/auth";

type Msg = { role: "user" | "assistant"; content: string; cards?: S["Card"][] };
const STARTERS = ["Có người tự xưng công an gọi cho tôi", "Shop yêu cầu chuyển cọc trước", "Tôi lỡ bấm vào link lạ"];
const GUEST_KEY = "tt.chat";

// Minimal, safe rendering of **bold** from model output (no HTML injection)
function Rich({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part.replace(/^\s*[*-]\s+/gm, "• ")}</span>)}</>;
}

function CardView({ c }: { c: S["Card"] }) {
  const nav = useNavigate();
  if (c.type === "indicator" && c.indicator) return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm"><p className="text-xs text-slate-500">Tra cứu chỉ dấu</p>
      <p className="flex flex-wrap items-center gap-2"><b className="font-mono">{c.indicator.display}</b><Badge className={IND_STATUS[c.indicator.status].cls}>{c.indicator.status === "reported" ? `${c.indicator.report_count} báo cáo` : IND_STATUS[c.indicator.status].label}</Badge></p></div>
  );
  if (c.type === "verdict" && c.verdict) return (
    <Link to={`/r/${c.verdict.check_id}`} className="block rounded-xl border border-slate-200 bg-white p-3 text-sm hover:border-brand-600">
      <p className="text-xs text-slate-500">Kết quả phân tích</p><div className="mt-1 flex items-center gap-2">{c.verdict.level && <LevelBadge level={c.verdict.level} />}<b>{c.verdict.headline}</b></div><p className="mt-1 text-xs text-brand-800 underline">Xem chi tiết</p></Link>
  );
  if (c.type === "report_draft" && c.report_draft) return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm"><p className="font-semibold">Bản nháp báo cáo</p><p className="mt-1 line-clamp-4">{c.report_draft.description}</p>
      <Button size="sm" className="mt-2" onClick={() => { sessionStorage.setItem("tt.reportDraft", JSON.stringify(c.report_draft)); nav("/bao-cao?draft=1"); }}>Gửi báo cáo</Button></div>
  );
  if (c.type === "family_message") return (
    <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm"><p className="font-semibold">Tin nhắn gửi người thân</p><p className="mt-1 whitespace-pre-wrap">{c.text}</p>
      <Button size="sm" variant="outline" className="mt-2" onClick={async () => { await navigator.clipboard.writeText(c.text ?? ""); toast.ok("Đã sao chép."); }}><Copy className="h-4 w-4" />Sao chép</Button></div>
  );
  if (c.type === "emergency") return (
    <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900"><p className="flex items-center gap-2 font-bold"><Siren className="h-4 w-4" />Các bước khẩn cấp</p><p className="mt-1">{c.text}</p><Link to="/khan-cap" className="mt-1 inline-block underline">Mở hướng dẫn khẩn cấp</Link></div>
  );
  return null;
}

export default function Assistant() {
  const { session } = useAuth();
  const loc = useLocation();
  const qc = useQueryClient();
  const [convId, setConvId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>(() => (session ? [] : JSON.parse(sessionStorage.getItem(GUEST_KEY) ?? "[]")));
  const [input, setInput] = useState((loc.state as { prefill?: string })?.prefill ?? "");
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const convs = useQuery({ queryKey: ["convs"], enabled: !!session, queryFn: () => call(api.GET("/v1/assistant/conversations")) });

  useEffect(() => { if (!session) sessionStorage.setItem(GUEST_KEY, JSON.stringify(msgs.slice(-40))); endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, session]);

  async function openConv(id: string) {
    const d = await call(api.GET("/v1/assistant/conversations/{id}", { params: { path: { id } } }));
    setConvId(id); setMsgs(d.messages.map((m) => ({ role: m.role, content: m.content, cards: m.cards })));
  }
  const m = useMutation({
    mutationFn: (text: string) => call(api.POST("/v1/assistant/messages", { body: { message: text, conversation_id: convId, history: session ? undefined : msgs.map((x) => ({ role: x.role, content: x.content })).slice(-20) } })),
    onMutate: (text) => { setErrMsg(null); setMsgs((x) => [...x, { role: "user", content: text }]); setInput(""); },
    onSuccess: (r) => { setMsgs((x) => [...x, { role: "assistant", content: r.reply, cards: r.cards }]); if (r.conversation_id) { setConvId(r.conversation_id); qc.invalidateQueries({ queryKey: ["convs"] }); } },
    onError: (e) => { setErrMsg(e.message); setMsgs((x) => x.slice(0, -1)); },
  });
  const send = (t: string) => { const v = t.trim(); if (v && !m.isPending) m.mutate(v); };

  return (
    <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-[220px_1fr]">
      <aside className="hidden md:block">
        {session ? (
          <div className="space-y-2">
            <Button variant="outline" className="w-full" onClick={() => { setConvId(null); setMsgs([]); }}><Plus className="h-4 w-4" />Cuộc trò chuyện mới</Button>
            <ul className="space-y-1 text-sm">{(convs.data ?? []).map((c) => (
              <li key={c.id}><button onClick={() => openConv(c.id)} className={cn("w-full truncate rounded-lg px-3 py-2 text-left hover:bg-slate-100", convId === c.id && "bg-brand-50 font-semibold")}>{c.title}</button></li>))}</ul>
          </div>
        ) : <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-600"><Link to="/dang-nhap?next=/hoi" className="font-semibold text-brand-800 underline">Đăng nhập</Link> để lưu cuộc trò chuyện.</p>}
      </aside>
      <Card className="flex min-h-[70vh] flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {msgs.length === 0 && (
            <div className="flex flex-col items-center gap-4 py-10 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-700 text-white"><Bot className="h-7 w-7" aria-hidden /></span>
              <p className="max-w-md text-slate-700">Xin chào! Tôi là trợ lý Tỉnh Táo. Kể cho tôi điều bạn đang gặp, tôi sẽ giúp bạn kiểm tra.</p>
              <div className="flex flex-wrap justify-center gap-2">{STARTERS.map((s) => <button key={s} onClick={() => { track("assistant_starter_used"); send(s); }} className="rounded-full border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">{s}</button>)}</div>
            </div>
          )}
          {msgs.map((x, i) => (
            <div key={i} className={cn("flex gap-2", x.role === "user" && "flex-row-reverse")}>
              <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", x.role === "user" ? "bg-slate-200" : "bg-brand-700 text-white")} aria-hidden>{x.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}</span>
              <div className={cn("max-w-[85%] space-y-2", x.role === "user" && "items-end")}>
                <div className={cn("rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap", x.role === "user" ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-900")}><span className="sr-only">{x.role === "user" ? "Bạn: " : "Trợ lý: "}</span>{x.role === "assistant" ? <Rich text={x.content} /> : x.content}</div>
                {x.cards?.map((c, k) => <CardView key={k} c={c} />)}
              </div>
            </div>
          ))}
          {m.isPending && <p className="pl-10 text-sm text-slate-500">Trợ lý đang trả lời…</p>}
          {errMsg && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{errMsg} {errMsg.includes("quá tải") && <Link to="/" className="underline">Kiểm tra nhanh</Link>}</p>}
          <div ref={endRef} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-end gap-2 border-t border-slate-200 p-3">
          <label htmlFor="msg" className="sr-only">Tin nhắn cho trợ lý</label>
          <Textarea id="msg" rows={2} maxLength={2000} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }} placeholder="Kể tình huống hoặc dán tin nhắn…" className="resize-none" />
          <Button type="submit" aria-label="Gửi" loading={m.isPending} disabled={!input.trim()}><Send className="h-4 w-4" /></Button>
        </form>
      </Card>
    </div>
  );
}
