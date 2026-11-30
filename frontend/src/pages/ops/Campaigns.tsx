// SCR-33/34 Chiến dịch (US-32)
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles, Plus, Send, Archive, Layers } from "lucide-react";
import { api, call, ApiProblem, type S } from "../../api/client";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Select, Skeleton, Textarea, toast } from "../../components/ui";
import { REPORT_STATUS, SEVERITY, fmtDate } from "../../lib/format";

const ST: Record<string, { label: string; cls: string }> = { draft: { label: "Bản nháp", cls: "bg-slate-100 text-slate-700" }, published: { label: "Đã xuất bản", cls: "bg-emerald-100 text-emerald-800" }, archived: { label: "Lưu trữ", cls: "bg-slate-200 text-slate-500" } };

export function Campaigns() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["opscamps"], queryFn: () => call(api.GET("/v1/ops/campaigns")) });
  const clusters = useQuery({ queryKey: ["clusters"], queryFn: () => call(api.GET("/v1/ops/clusters")) });
  const create = useMutation({ mutationFn: (b: S["CampaignCreate"]) => call(api.POST("/v1/ops/campaigns", { body: b })), onSuccess: (c) => { qc.invalidateQueries(); nav(`/ops/chien-dich/${c.id}`); } });
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Chiến dịch</h1><Button onClick={() => create.mutate({})} loading={create.isPending}><Plus className="h-4 w-4" />Tạo chiến dịch</Button></div>
      <Card className="p-5">
        <h2 className="mb-1 flex items-center gap-2 font-bold"><Layers className="h-5 w-5 text-violet-700" aria-hidden />Gợi ý cụm mới (AI)</h2>
        <p className="mb-3 text-sm text-slate-600">Các báo cáo chưa gắn chiến dịch, có chung chỉ dấu hoặc cùng thủ đoạn và nội dung tương đồng cao.</p>
        {clusters.isLoading ? <Skeleton className="h-16" /> : !clusters.data?.length ? <p className="text-sm text-slate-500">Chưa có cụm nào.</p> : (
          <ul className="space-y-2">{clusters.data.map((c, i) => (
            <li key={i} className="flex flex-wrap items-center gap-3 rounded-xl border border-violet-200 bg-violet-50 p-3"><span className="flex-1 font-semibold">{c.label}</span>
              <Button size="sm" loading={create.isPending} onClick={() => create.mutate({ report_ids: c.report_ids, scam_type_slug: c.scam_type_slug ?? undefined })}>Tạo chiến dịch từ cụm</Button></li>))}</ul>
        )}
      </Card>
      {list.isLoading ? <Skeleton className="h-40" /> : list.isError ? <ErrorBox message={(list.error as Error).message} /> : !list.data?.length ? <Empty title="Chưa có chiến dịch nào." /> : (
        <Card className="divide-y divide-slate-100">{list.data.map((c) => (
          <Link key={c.id} to={`/ops/chien-dich/${c.id}`} className="flex flex-wrap items-center gap-2 p-4 hover:bg-slate-50">
            <Badge className={ST[c.status].cls}>{ST[c.status].label}</Badge><Badge className={SEVERITY[c.severity].cls}>{SEVERITY[c.severity].label}</Badge>
            <span className="min-w-0 flex-1 truncate font-semibold">{c.title || "(chưa đặt tên)"}</span><span className="text-sm text-slate-500">{c.report_count} báo cáo · {fmtDate(c.updated_at)}</span>
          </Link>))}</Card>
      )}
    </div>
  );
}

export function CampaignEditor() {
  const { id } = useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["opscamp", id], queryFn: () => call(api.GET("/v1/ops/campaigns/{id}", { params: { path: { id: id! } } })) });
  const types = useQuery({ queryKey: ["types"], queryFn: () => call(api.GET("/v1/scam-types")) });
  const [f, setF] = useState({ title: "", scam_type_slug: "", severity: "medium", warning: "", signs: "", actions: "" });
  useEffect(() => { if (q.data) setF({ title: q.data.title, scam_type_slug: q.data.scam_type_slug ?? "", severity: q.data.severity, warning: q.data.warning, signs: q.data.signs.join("\n"), actions: q.data.actions.join("\n") }); }, [q.data]);
  const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 10);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["opscamp", id] }); qc.invalidateQueries({ queryKey: ["opscamps"] }); };
  const save = useMutation({ mutationFn: () => call(api.PATCH("/v1/ops/campaigns/{id}", { params: { path: { id: id! } }, body: { version: q.data!.version, title: f.title, scam_type_slug: f.scam_type_slug || null, severity: f.severity as S["Severity"], warning: f.warning, signs: lines(f.signs), actions: lines(f.actions) } })), onSuccess: () => { toast.ok("Đã lưu."); refresh(); } });
  const draft = useMutation({ mutationFn: () => call(api.POST("/v1/ops/campaigns/{id}/draft", { params: { path: { id: id! } } })), onSuccess: (d) => { setF({ title: d.title, scam_type_slug: d.scam_type_slug ?? f.scam_type_slug, severity: d.severity, warning: d.warning, signs: d.signs.join("\n"), actions: d.actions.join("\n") }); toast.ok("AI đã soạn bản nháp — hãy kiểm tra trước khi lưu."); } });
  const publish = useMutation({ mutationFn: async () => { await save.mutateAsync(); return call(api.POST("/v1/ops/campaigns/{id}/publish", { params: { path: { id: id! } } })); }, onSuccess: () => { toast.ok("Đã xuất bản cảnh báo."); refresh(); } });
  const archive = useMutation({ mutationFn: () => call(api.POST("/v1/ops/campaigns/{id}/archive", { params: { path: { id: id! } } })), onSuccess: refresh });
  const unlink = useMutation({ mutationFn: (rid: string) => call(api.PATCH("/v1/ops/campaigns/{id}", { params: { path: { id: id! } }, body: { version: q.data!.version, remove_report_ids: [rid] } })), onSuccess: refresh });
  if (q.isLoading) return <Skeleton className="h-96" />;
  if (q.isError || !q.data) return <Empty title="Không tìm thấy chiến dịch."><Link to="/ops/chien-dich" className="underline">Danh sách</Link></Empty>;
  const c = q.data;
  const e = (save.error ?? publish.error ?? draft.error) as ApiProblem | null;
  return (
    <div className="space-y-4">
      <Link to="/ops/chien-dich" className="text-sm text-brand-800 underline">← Chiến dịch</Link>
      <div className="flex flex-wrap items-center gap-2"><h1 className="mr-auto text-2xl font-extrabold">Soạn chiến dịch</h1><Badge className={ST[c.status].cls}>{ST[c.status].label}</Badge>{c.status === "published" && <Link to={`/canh-bao/${c.id}`} className="text-sm underline">Xem trang công khai</Link>}</div>
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card className="space-y-4 p-5">
          <Button variant="outline" loading={draft.isPending} onClick={() => draft.mutate()}><Sparkles className="h-4 w-4 text-violet-700" />{draft.isPending ? "AI đang soạn bản nháp…" : "Tạo bản nháp bằng AI"}</Button>
          <Field label="Tiêu đề" htmlFor="t"><Input id="t" maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Thủ đoạn" htmlFor="st"><Select id="st" value={f.scam_type_slug} onChange={(e) => setF({ ...f, scam_type_slug: e.target.value })}><option value="">—</option>{(types.data ?? []).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</Select></Field>
            <Field label="Mức độ" htmlFor="sv"><Select id="sv" value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })}>{Object.entries(SEVERITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
          </div>
          <Field label="Nội dung cảnh báo" htmlFor="w"><Textarea id="w" rows={5} value={f.warning} onChange={(e) => setF({ ...f, warning: e.target.value })} /></Field>
          <Field label="Dấu hiệu (mỗi dòng một ý)" htmlFor="sg"><Textarea id="sg" rows={4} value={f.signs} onChange={(e) => setF({ ...f, signs: e.target.value })} /></Field>
          <Field label="Việc nên làm (mỗi dòng một ý)" htmlFor="ac"><Textarea id="ac" rows={4} value={f.actions} onChange={(e) => setF({ ...f, actions: e.target.value })} /></Field>
          {e && <ErrorBox message={e.message} />}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" loading={save.isPending} onClick={() => save.mutate()}>Lưu</Button>
            <Button loading={publish.isPending} onClick={() => publish.mutate()}><Send className="h-4 w-4" />Xuất bản</Button>
            {c.status !== "archived" && <Button variant="ghost" onClick={() => archive.mutate()}><Archive className="h-4 w-4" />Lưu trữ</Button>}
          </div>
        </Card>
        <Card className="space-y-2 p-4">
          <h2 className="font-bold">Báo cáo liên quan ({c.reports.length})</h2>
          {!c.reports.length ? <p className="text-sm text-slate-500">Chưa có báo cáo. Gộp từ hàng đợi báo cáo.</p> : c.reports.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 p-3 text-sm"><div className="flex items-center gap-2"><Badge className={REPORT_STATUS[r.status].cls}>{REPORT_STATUS[r.status].label}</Badge><button className="ml-auto text-xs text-slate-500 underline" onClick={() => unlink.mutate(r.id)}>Gỡ</button></div><p className="mt-1 line-clamp-3">{r.ai_summary ?? r.description}</p></div>
          ))}
          {c.indicators.length > 0 && <><h3 className="pt-2 font-bold">Chỉ dấu</h3><div className="flex flex-wrap gap-1">{c.indicators.map((i) => <Badge key={i.value} className="bg-slate-100 text-slate-700">{i.display}</Badge>)}</div></>}
        </Card>
      </div>
    </div>
  );
}
