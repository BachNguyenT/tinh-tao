// SCR-02 Kết quả kiểm tra (US-01, US-06, US-15)
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Copy, FileWarning, Hand, Share2, ThumbsDown, ThumbsUp, RotateCcw } from "lucide-react";
import { api, call, track, type S } from "../api/client";
import { VerdictView } from "../components/Verdict";
import { Button, Dialog, ErrorBox, Skeleton, toast, Empty } from "../components/ui";
import { useAuth } from "../lib/auth";
import { SITE_URL } from "../lib/env";

export function ShareDialog({ open, onClose, info }: { open: boolean; onClose: () => void; info: S["ShareInfo"] | null }) {
  const link = info ? `${SITE_URL}/#/s/${info.token}` : "";
  const copy = async (t: string) => { await navigator.clipboard.writeText(t); toast.ok("Đã sao chép."); track("share_copied"); };
  return (
    <Dialog open={open} onClose={onClose} title="Chia sẻ cảnh báo">
      {info && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Gửi cho người thân để họ cùng cảnh giác. Trang chia sẻ không hiện danh tính của bạn và che bớt số điện thoại, số tài khoản.</p>
          <div className="rounded-xl bg-slate-50 p-3 text-sm whitespace-pre-wrap">{info.share_text}</div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => copy(info.share_text)}><Copy className="h-4 w-4" />Sao chép tin nhắn cảnh báo</Button>
            <Button variant="outline" onClick={() => copy(link)}>Sao chép liên kết</Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

export default function Result() {
  const { id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { session } = useAuth();
  const [share, setShare] = useState<S["ShareInfo"] | null>(null);
  const [comment, setComment] = useState("");
  const q = useQuery({ queryKey: ["check", id], initialData: (loc.state as S["Check"]) ?? undefined, queryFn: () => call(api.GET("/v1/checks/{id}", { params: { path: { id: id! } } })) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["check", id] });
  const stop = useMutation({ mutationFn: () => call(api.POST("/v1/checks/{id}/stop", { params: { path: { id: id! } } })), onSuccess: refresh });
  const fb = useMutation({ mutationFn: (v: boolean) => call(api.POST("/v1/checks/{id}/feedback", { params: { path: { id: id! } }, body: { is_correct: v, comment: comment || undefined } })), onSuccess: () => { toast.ok("Cảm ơn phản hồi của bạn!"); refresh(); } });
  const sh = useMutation({ mutationFn: () => call(api.POST("/v1/checks/{id}/share", { params: { path: { id: id! } } })), onSuccess: (d) => setShare(d), onError: (e) => toast.err(e.message) });

  if (q.isLoading) return <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;
  if (q.isError || !q.data) return <Empty title="Không tìm thấy kết quả này."><Link to="/" className="text-brand-800 underline">Kiểm tra nội dung khác</Link></Empty>;
  const c = q.data;
  const high = c.level === "danger" || c.level === "scam";
  const fbSent = c.feedback !== null && c.feedback !== undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <VerdictView verdict={c.verdict} kind={c.kind} preview={c.input_text} degraded={c.degraded} cached={c.cached} createdAt={c.created_at}>
        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          {high && (c.stopped
            ? <p className="rounded-xl bg-emerald-50 p-3 text-center font-bold text-emerald-800">Bạn đã an toàn hơn 💪</p>
            : <Button size="lg" className="w-full bg-emerald-600 hover:bg-emerald-700" loading={stop.isPending} onClick={() => stop.mutate()}><Hand className="h-5 w-5" />Tôi đã dừng lại</Button>)}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => session ? nav(`/bao-cao?check=${c.id}`) : nav(`/dang-nhap?next=${encodeURIComponent(`/bao-cao?check=${c.id}`)}&msg=report`)}><FileWarning className="h-4 w-4" />Báo cáo lừa đảo</Button>
            <Button variant="outline" loading={sh.isPending} onClick={() => sh.mutate()}><Share2 className="h-4 w-4" />Chia sẻ</Button>
            <Button variant="outline" onClick={() => nav("/hoi", { state: { prefill: `Mình vừa kiểm tra một nội dung và nhận kết quả "${c.verdict.headline}". Mình nên làm gì tiếp?` } })}><Bot className="h-4 w-4" />Hỏi trợ lý</Button>
            <Button variant="ghost" onClick={() => nav("/")}><RotateCcw className="h-4 w-4" />Kiểm tra nội dung khác</Button>
          </div>
          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-sm font-semibold">Kết quả này có đúng không?</p>
            {fbSent ? <p className="text-sm text-slate-600">Bạn đã đánh giá: <b>{c.feedback ? "Đúng" : "Sai"}</b>. Có thể chọn lại.</p> : null}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input aria-label="Góp ý thêm (không bắt buộc)" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Góp ý thêm (không bắt buộc)" className="h-9 min-w-48 flex-1 rounded-lg border border-slate-300 px-3 text-sm" />
              <Button size="sm" variant={c.feedback === true ? "primary" : "outline"} onClick={() => fb.mutate(true)}><ThumbsUp className="h-4 w-4" />Đúng</Button>
              <Button size="sm" variant={c.feedback === false ? "danger" : "outline"} onClick={() => fb.mutate(false)}><ThumbsDown className="h-4 w-4" />Sai</Button>
            </div>
          </div>
          {(stop.error || fb.error) && <ErrorBox message={(stop.error ?? fb.error)!.message} />}
        </div>
      </VerdictView>
      <ShareDialog open={!!share} onClose={() => setShare(null)} info={share} />
    </div>
  );
}
