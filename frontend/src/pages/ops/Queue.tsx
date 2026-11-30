// SCR-31/32 Hàng đợi báo cáo (US-30, US-31, US-32)
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles, RefreshCw } from "lucide-react";
import { api, call, ApiProblem, type S } from "../../api/client";
import { Badge, Button, Card, Dialog, Empty, ErrorBox, Pager, Select, Skeleton, Textarea, toast } from "../../components/ui";
import { CHANNEL, IND_STATUS, REPORT_STATUS, SEVERITY, fmtDate, fmtVnd } from "../../lib/format";

export default function Queue() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("received");
  const [sev, setSev] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["opsreports", page, status, sev], queryFn: () => call(api.GET("/v1/ops/reports", { params: { query: { page, status: (status || undefined) as S["ReportStatus"] | undefined, severity: (sev || undefined) as S["Severity"] | undefined } } })) });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3"><h1 className="mr-auto text-2xl font-extrabold">Hàng đợi báo cáo</h1>
        <Select aria-label="Trạng thái" className="w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">Tất cả</option>{Object.entries(REPORT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        <Select aria-label="Mức độ" className="w-40" value={sev} onChange={(e) => { setSev(e.target.value); setPage(1); }}><option value="">Mọi mức độ</option>{Object.entries(SEVERITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
      {q.isLoading ? <Skeleton className="h-64" /> : q.isError ? <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data?.items.length ? <Empty title="Hàng đợi trống — tuyệt vời!" /> : (
        <>
          <Card className="divide-y divide-slate-100">
            {q.data.items.map((r) => (
              <button key={r.id} onClick={() => setOpen(r.id)} className="flex w-full flex-col gap-1 p-4 text-left hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-4">
                <span className="w-12 shrink-0 text-center"><span className="block text-xl font-extrabold">{r.ai_priority ?? "—"}</span><span className="text-[10px] text-slate-500">ưu tiên</span></span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2"><Badge className={REPORT_STATUS[r.status].cls}>{REPORT_STATUS[r.status].label}</Badge>{r.ai_severity && <Badge className={SEVERITY[r.ai_severity].cls}>{SEVERITY[r.ai_severity].label}</Badge>}{r.campaign_id && <Badge className="bg-violet-100 text-violet-800">Đã gắn chiến dịch</Badge>}{r.ai_status !== "done" && <Badge className="bg-slate-100 text-slate-600">AI chưa phân tích</Badge>}<span className="text-xs text-slate-500">{CHANNEL[r.channel]} · {fmtDate(r.created_at)}</span></span>
                  <span className="mt-1 block truncate text-sm">{r.ai_summary ?? r.description}</span>
                </span>
              </button>
            ))}
          </Card>
          <Pager page={page} total={q.data.pagination.total} size={q.data.pagination.page_size} onPage={setPage} />
        </>
      )}
      {open && <ReportDrawer id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ReportDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [reason, setReason] = useState("");
  const [camp, setCamp] = useState("");
  const q = useQuery({ queryKey: ["opsreport", id], queryFn: () => call(api.GET("/v1/ops/reports/{id}", { params: { path: { id } } })) });
  const camps = useQuery({ queryKey: ["opscamps", "open"], queryFn: () => call(api.GET("/v1/ops/campaigns")) });
  const types = useQuery({ queryKey: ["types"], queryFn: () => call(api.GET("/v1/scam-types")) });
  const typeName = (s?: string | null) => types.data?.find((t) => t.slug === s)?.name ?? s ?? "—";
  const done = (msg: string) => { toast.ok(msg); qc.invalidateQueries({ queryKey: ["opsreports"] }); qc.invalidateQueries({ queryKey: ["opsreport", id] }); };
  const upd = useMutation({ mutationFn: (b: S["OpsReportUpdate"]) => call(api.PATCH("/v1/ops/reports/{id}", { params: { path: { id } }, body: b })), onSuccess: () => done("Đã cập nhật báo cáo.") });
  const retri = useMutation({ mutationFn: () => call(api.POST("/v1/ops/reports/{id}/retriage", { params: { path: { id } } })), onSuccess: () => done("AI đã phân tích lại.") });
  const newCamp = useMutation({ mutationFn: () => call(api.POST("/v1/ops/campaigns", { body: { report_ids: [id, ...(q.data?.similar ?? []).filter((s) => !s.campaign_id).map((s) => s.id)], scam_type_slug: q.data?.ai_category ?? undefined, severity: (q.data?.ai_severity ?? "medium") as S["Severity"] } })), onSuccess: (c) => { qc.invalidateQueries(); nav(`/ops/chien-dich/${c.id}`); } });
  const r = q.data;
  const conflict = (upd.error as ApiProblem | null)?.status === 409;
  return (
    <Dialog open onClose={onClose} title="Chi tiết báo cáo" wide>
      {q.isLoading || !r ? <Skeleton className="h-64" /> : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2"><Badge className={REPORT_STATUS[r.status].cls}>{REPORT_STATUS[r.status].label}</Badge><span className="text-sm text-slate-500">{CHANNEL[r.channel]} · {fmtDate(r.created_at)} · Người báo cáo: {r.reporter_name ?? "Ẩn danh"}{r.amount_lost ? ` · Thiệt hại ${fmtVnd(r.amount_lost)}` : ""}</span></div>
          <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-violet-900"><Sparkles className="h-4 w-4" aria-hidden />AI phân tích {r.ai_status === "failed" && "— thất bại"}</p>
            {r.ai_status === "done" ? (<><p className="mt-1">{r.ai_summary}</p><p className="mt-2 text-sm">Phân loại: <b>{typeName(r.ai_category)}</b> · Mức độ: <b>{r.ai_severity ? SEVERITY[r.ai_severity].label : "—"}</b> · Ưu tiên: <b>{r.ai_priority}</b></p></>) : <p className="mt-1 text-sm">AI chưa phân tích</p>}
            <Button size="sm" variant="ghost" className="mt-2" loading={retri.isPending} onClick={() => retri.mutate()}><RefreshCw className="h-4 w-4" />Phân tích lại</Button>
          </div>
          <section><h3 className="mb-1 font-bold">Nội dung báo cáo</h3><p className="whitespace-pre-wrap text-sm">{r.description}</p></section>
          {r.indicators.length > 0 && <section><h3 className="mb-1 font-bold">Chỉ dấu</h3><div className="flex flex-wrap gap-2">{r.indicators.map((i) => <Badge key={i.value} className={IND_STATUS[i.status].cls}>{i.display} · {i.report_count} báo cáo</Badge>)}</div></section>}
          <section><h3 className="mb-1 font-bold">Báo cáo tương tự</h3>{r.similar.length ? <ul className="space-y-1 text-sm">{r.similar.map((s) => <li key={s.id} className="flex gap-2"><Badge className="bg-slate-100 text-slate-700">{Math.round(s.similarity * 100)}%</Badge><span className="truncate">{s.ai_summary}</span></li>)}</ul> : <p className="text-sm text-slate-500">Chưa có dữ liệu.</p>}</section>
          {conflict ? <ErrorBox message="Báo cáo này vừa được người khác cập nhật. Tải lại?" onRetry={() => { upd.reset(); q.refetch(); }} /> : upd.error && <ErrorBox message={upd.error.message} />}
          <div className="space-y-3 rounded-xl border border-slate-200 p-4">
            <Textarea aria-label="Lý do / ghi chú" rows={2} placeholder="Lý do (bắt buộc khi Không đủ căn cứ)" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" loading={upd.isPending} onClick={() => upd.mutate({ version: r.version, status: "confirmed", reason: reason || undefined })}>Xác nhận lừa đảo</Button>
              <Button variant="outline" onClick={() => { if (!reason.trim()) return toast.err("Vui lòng nhập lý do."); upd.mutate({ version: r.version, status: "rejected", reason }); }}>Không đủ căn cứ</Button>
              {r.status === "received" && <Button variant="ghost" onClick={() => upd.mutate({ version: r.version, status: "in_review" })}>Đánh dấu đang xem xét</Button>}
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <Select aria-label="Gộp vào chiến dịch" className="w-64" value={camp} onChange={(e) => setCamp(e.target.value)}><option value="">Gộp vào chiến dịch…</option>{(camps.data ?? []).filter((c) => c.status !== "archived").map((c) => <option key={c.id} value={c.id}>{c.title || "(chưa đặt tên)"}</option>)}</Select>
              <Button size="sm" variant="outline" disabled={!camp} onClick={() => upd.mutate({ version: r.version, campaign_id: camp })}>Gộp</Button>
              <Button size="sm" loading={newCamp.isPending} onClick={() => newCamp.mutate()}>Tạo chiến dịch mới</Button>
              {r.campaign_id && <Link to={`/ops/chien-dich/${r.campaign_id}`} className="text-sm text-brand-800 underline">Mở chiến dịch</Link>}
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
