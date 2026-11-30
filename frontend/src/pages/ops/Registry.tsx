// SCR-35/36 Chỉ dấu & khiếu nại (US-33, US-13a) + SCR-40 KB editor (US-35)
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, call, type S } from "../../api/client";
import { Badge, Button, Card, Dialog, Empty, ErrorBox, Field, Input, Pager, Select, Skeleton, Tabs, Textarea, toast } from "../../components/ui";
import { IND_STATUS, SEVERITY, fmtDate } from "../../lib/format";

export function Indicators() {
  const [tab, setTab] = useState<"ind" | "appeal">("ind");
  return (
    <div className="space-y-4"><h1 className="text-2xl font-extrabold">Chỉ dấu & khiếu nại</h1>
      <div className="max-w-sm"><Tabs label="Mục" value={tab} onChange={setTab} items={[{ value: "ind", label: "Chỉ dấu" }, { value: "appeal", label: "Khiếu nại" }]} /></div>
      {tab === "ind" ? <IndicatorList /> : <Appeals />}</div>
  );
}
function IndicatorList() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1); const [qq, setQq] = useState(""); const [status, setStatus] = useState("");
  const [edit, setEdit] = useState<S["Indicator"] | null>(null); const [ns, setNs] = useState("confirmed"); const [reason, setReason] = useState("");
  const q = useQuery({ queryKey: ["inds", page, qq, status], queryFn: () => call(api.GET("/v1/ops/indicators", { params: { query: { page, q: qq || undefined, status: (status || undefined) as S["IndicatorStatus"] | undefined } } })) });
  const m = useMutation({ mutationFn: () => call(api.PATCH("/v1/ops/indicators/{id}", { params: { path: { id: edit!.id } }, body: { status: ns as "confirmed", reason } })), onSuccess: () => { toast.ok("Đã cập nhật trạng thái."); setEdit(null); setReason(""); qc.invalidateQueries({ queryKey: ["inds"] }); } });
  return (
    <>
      <div className="flex flex-wrap gap-2"><Input aria-label="Tìm kiếm" className="max-w-xs" placeholder="Tìm số, tài khoản, tên miền…" value={qq} onChange={(e) => { setQq(e.target.value); setPage(1); }} />
        <Select aria-label="Trạng thái" className="w-48" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Mọi trạng thái</option><option value="reported">Đã có báo cáo</option><option value="confirmed">Đã xác nhận</option><option value="cleared">Đã gỡ</option></Select></div>
      {q.isLoading ? <Skeleton className="h-40" /> : !q.data?.items.length ? <Empty title="Chưa có chỉ dấu." /> : (
        <Card className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Giá trị</th><th className="p-3">Loại</th><th className="p-3">Trạng thái</th><th className="p-3">Báo cáo</th><th className="p-3">Gần nhất</th><th className="p-3" /></tr></thead>
          <tbody className="divide-y divide-slate-100">{q.data.items.map((i) => (
            <tr key={i.id}><td className="p-3 font-mono">{i.display}</td><td className="p-3">{i.kind}</td><td className="p-3"><Badge className={IND_STATUS[i.status].cls}>{IND_STATUS[i.status].label}</Badge></td><td className="p-3">{i.report_count}</td><td className="p-3">{fmtDate(i.last_seen_at)}</td>
              <td className="p-3"><Button size="sm" variant="outline" onClick={() => { setEdit(i); setNs(i.status === "confirmed" ? "cleared" : "confirmed"); }}>Đổi trạng thái</Button></td></tr>))}</tbody></table></Card>
      )}
      {q.data && <Pager page={page} total={q.data.pagination.total} size={q.data.pagination.page_size} onPage={setPage} />}
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={`Đổi trạng thái: ${edit?.display ?? ""}`}>
        <div className="space-y-3"><Field label="Trạng thái mới" htmlFor="ns"><Select id="ns" value={ns} onChange={(e) => setNs(e.target.value)}><option value="reported">Đã có báo cáo</option><option value="confirmed">Đã xác nhận lừa đảo</option><option value="cleared">Gỡ cảnh báo</option></Select></Field>
          <Field label="Lý do (bắt buộc)" htmlFor="rs"><Textarea id="rs" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          {m.error && <ErrorBox message={m.error.message} />}<Button disabled={reason.trim().length < 3} loading={m.isPending} onClick={() => m.mutate()}>Lưu</Button></div>
      </Dialog>
    </>
  );
}
function Appeals() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("pending");
  const [reason, setReason] = useState<Record<string, string>>({});
  const q = useQuery({ queryKey: ["appeals", status], queryFn: () => call(api.GET("/v1/ops/appeals", { params: { query: { status: (status || undefined) as S["AppealStatus"] | undefined } } })) });
  const m = useMutation({ mutationFn: (v: { id: string; status: "approved" | "rejected" }) => call(api.PATCH("/v1/ops/appeals/{id}", { params: { path: { id: v.id } }, body: { status: v.status, reason: reason[v.id] ?? "" } })), onSuccess: () => { toast.ok("Đã cập nhật trạng thái."); qc.invalidateQueries({ queryKey: ["appeals"] }); qc.invalidateQueries({ queryKey: ["inds"] }); }, onError: (e) => toast.err(e.message) });
  return (
    <>
      <Select aria-label="Trạng thái" className="w-48" value={status} onChange={(e) => setStatus(e.target.value)}><option value="pending">Chờ xử lý</option><option value="approved">Đã chấp nhận</option><option value="rejected">Đã từ chối</option><option value="">Tất cả</option></Select>
      {q.isLoading ? <Skeleton className="h-32" /> : !q.data?.length ? <Empty title="Không có khiếu nại." /> : q.data.map((a) => (
        <Card key={a.id} className="space-y-2 p-4">
          <div className="flex flex-wrap items-center gap-2"><b className="font-mono">{a.indicator?.display}</b>{a.indicator && <Badge className={IND_STATUS[a.indicator.status].cls}>{IND_STATUS[a.indicator.status].label}</Badge>}<span className="text-xs text-slate-500">{a.relation} · {a.contact_email} · {fmtDate(a.created_at)}</span></div>
          <p className="text-sm">{a.explanation}</p>
          {a.status === "pending" ? (
            <div className="flex flex-wrap gap-2"><Input aria-label="Lý do quyết định" className="max-w-sm" placeholder="Lý do quyết định" value={reason[a.id] ?? ""} onChange={(e) => setReason({ ...reason, [a.id]: e.target.value })} />
              <Button size="sm" disabled={(reason[a.id] ?? "").trim().length < 3} onClick={() => m.mutate({ id: a.id, status: "approved" })}>Chấp nhận (gỡ cảnh báo)</Button>
              <Button size="sm" variant="outline" disabled={(reason[a.id] ?? "").trim().length < 3} onClick={() => m.mutate({ id: a.id, status: "rejected" })}>Từ chối</Button></div>
          ) : <p className="text-sm text-slate-500">{a.status === "approved" ? "Đã chấp nhận" : "Đã từ chối"}: {a.decision_reason}</p>}
        </Card>
      ))}
    </>
  );
}

const blank: S["ScamTypeUpsert"] = { slug: "", name: "", summary: "", how_it_works: "", signs: [], example: "", actions: [], published: true, default_severity: "medium", icon: "shield" };
export function KbEditor() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["opstypes"], queryFn: () => call(api.GET("/v1/ops/scam-types")) });
  const [edit, setEdit] = useState<{ orig: string | null; v: S["ScamTypeUpsert"] } | null>(null);
  const m = useMutation({
    mutationFn: () => { const v = edit!.v; return edit!.orig ? call(api.PUT("/v1/ops/scam-types/{slug}", { params: { path: { slug: edit!.orig } }, body: v })) : call(api.POST("/v1/ops/scam-types", { body: v })); },
    onSuccess: () => { toast.ok("Đã lưu thủ đoạn."); setEdit(null); qc.invalidateQueries({ queryKey: ["opstypes"] }); qc.invalidateQueries({ queryKey: ["types"] }); },
  });
  const set = (k: keyof S["ScamTypeUpsert"], val: unknown) => setEdit((e) => e && { ...e, v: { ...e.v, [k]: val } });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Thư viện thủ đoạn (KB)</h1><Button onClick={() => setEdit({ orig: null, v: blank })}>Thêm thủ đoạn</Button></div>
      <p className="text-sm text-slate-600">Mỗi lần lưu, nội dung được nhúng (embedding) lại để AI dùng khi đối chiếu tin nhắn của người dùng.</p>
      {q.isLoading ? <Skeleton className="h-40" /> : !q.data?.length ? <Empty title="Chưa có thủ đoạn nào." /> : (
        <Card className="divide-y divide-slate-100">{q.data.map((t) => (
          <div key={t.slug} className="flex flex-wrap items-center gap-2 p-3"><b className="flex-1">{t.name}</b><Badge className={SEVERITY[t.default_severity].cls}>{SEVERITY[t.default_severity].label}</Badge>{!t.published && <Badge className="bg-slate-200 text-slate-600">Ẩn</Badge>}
            <Button size="sm" variant="outline" onClick={() => setEdit({ orig: t.slug, v: { slug: t.slug, name: t.name, summary: t.summary, how_it_works: t.how_it_works, signs: t.signs, example: t.example, actions: t.actions, published: t.published, default_severity: t.default_severity, icon: t.icon } })}>Sửa</Button></div>))}</Card>
      )}
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit?.orig ? "Sửa thủ đoạn" : "Thêm thủ đoạn"} wide>
        {edit && (
          <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Slug" htmlFor="sl"><Input id="sl" value={edit.v.slug} onChange={(e) => set("slug", e.target.value)} /></Field><Field label="Tên" htmlFor="nm"><Input id="nm" value={edit.v.name} onChange={(e) => set("name", e.target.value)} /></Field></div>
            <Field label="Tóm tắt" htmlFor="sm"><Textarea id="sm" rows={2} value={edit.v.summary} onChange={(e) => set("summary", e.target.value)} /></Field>
            <Field label="Cách hoạt động" htmlFor="hw"><Textarea id="hw" rows={3} value={edit.v.how_it_works} onChange={(e) => set("how_it_works", e.target.value)} /></Field>
            <Field label="Dấu hiệu (mỗi dòng một ý)" htmlFor="sg"><Textarea id="sg" rows={3} value={edit.v.signs.join("\n")} onChange={(e) => set("signs", e.target.value.split("\n").filter((x) => x.trim()))} /></Field>
            <Field label="Ví dụ" htmlFor="ex"><Textarea id="ex" rows={2} value={edit.v.example} onChange={(e) => set("example", e.target.value)} /></Field>
            <Field label="Việc nên làm (mỗi dòng một ý)" htmlFor="ac"><Textarea id="ac" rows={3} value={edit.v.actions.join("\n")} onChange={(e) => set("actions", e.target.value.split("\n").filter((x) => x.trim()))} /></Field>
            <div className="flex flex-wrap items-center gap-4"><Select aria-label="Mức độ" className="w-48" value={edit.v.default_severity} onChange={(e) => set("default_severity", e.target.value)}>{Object.entries(SEVERITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.v.published} onChange={(e) => set("published", e.target.checked)} />Hiển thị công khai</label></div>
            {m.error && <ErrorBox message={m.error.message} />}<Button type="submit" loading={m.isPending}>Lưu</Button>
          </form>
        )}
      </Dialog>
    </div>
  );
}
