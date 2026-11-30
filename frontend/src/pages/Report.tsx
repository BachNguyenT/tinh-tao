// SCR-06 Báo cáo lừa đảo + SCR-07 Báo cáo của tôi (US-09, US-10)
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { FileWarning, Plus, Trash2 } from "lucide-react";
import { api, call, type S } from "../api/client";
import { Button, Card, Empty, ErrorBox, Field, Input, Pager, Select, Skeleton, Textarea, Badge, toast } from "../components/ui";
import { CHANNEL, IND_STATUS, REPORT_STATUS, fmtDate, fmtVnd } from "../lib/format";

type Ind = { kind: "phone" | "account" | "url"; value: string };

export function ReportForm() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const checkId = sp.get("check");
  const types = useQuery({ queryKey: ["types"], queryFn: () => call(api.GET("/v1/scam-types")) });
  const [f, setF] = useState({ scam_type_slug: "", channel: "other", description: "", amount: "", occurred_on: "", truthful: false });
  const [inds, setInds] = useState<Ind[]>([]);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const apply = (d: S["ReportDraft"]) => {
      setF((x) => ({ ...x, scam_type_slug: d.scam_type_slug ?? "", channel: d.channel, description: d.description }));
      setInds(d.indicators.map((i) => ({ kind: i.kind === "domain" ? "url" : (i.kind as Ind["kind"]), value: i.value })));
    };
    if (checkId) call(api.GET("/v1/reports/draft-from-check/{id}", { params: { path: { id: checkId } } })).then(apply).catch(() => {});
    else if (sp.get("draft")) { const d = sessionStorage.getItem("tt.reportDraft"); if (d) apply(JSON.parse(d)); }
  }, [checkId, sp]);
  const m = useMutation({
    mutationFn: () => call(api.POST("/v1/reports", { body: {
      check_id: checkId, scam_type_slug: f.scam_type_slug || null, channel: f.channel as S["ReportCreate"]["channel"], description: f.description.trim(),
      amount_lost: f.amount ? Number(f.amount.replace(/\D/g, "")) : null, occurred_on: f.occurred_on || null,
      indicators: inds.filter((i) => i.value.trim()).map((i) => ({ kind: i.kind, value: i.value.trim() })), confirm_truthful: f.truthful } })),
    onSuccess: () => { sessionStorage.removeItem("tt.reportDraft"); toast.ok("Cảm ơn bạn! Báo cáo đã được gửi tới đội vận hành."); nav("/bao-cao-cua-toi"); },
  });
  function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (!inds.some((i) => i.value.trim()) && f.description.trim().length < 30) return setErr("Hãy thêm ít nhất một số điện thoại, số tài khoản, đường link, hoặc mô tả chi tiết hơn.");
    if (!f.truthful) return setErr("Vui lòng xác nhận thông tin là trung thực.");
    m.mutate();
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><FileWarning className="h-7 w-7 text-red-600" aria-hidden />Báo cáo lừa đảo</h1>
      <p className="text-slate-600">Báo cáo của bạn được AI tóm tắt và chuyển tới đội vận hành để xác minh, rồi cảnh báo cho cộng đồng.</p>
      <Card className="p-5">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Thủ đoạn" htmlFor="type"><Select id="type" value={f.scam_type_slug} onChange={(e) => setF({ ...f, scam_type_slug: e.target.value })}><option value="">Không rõ</option>{(types.data ?? []).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</Select></Field>
            <Field label="Kênh tiếp cận" htmlFor="channel"><Select id="channel" value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })}>{Object.entries(CHANNEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          </div>
          <Field label="Mô tả sự việc" htmlFor="desc"><Textarea id="desc" rows={6} maxLength={4000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Kẻ gian liên hệ thế nào, yêu cầu gì, bạn đã làm gì…" /></Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Số điện thoại / số tài khoản / đường link của kẻ gian</legend>
            {inds.map((i, k) => (
              <div key={k} className="flex gap-2">
                <Select aria-label="Loại chỉ dấu" className="w-36" value={i.kind} onChange={(e) => setInds(inds.map((x, j) => j === k ? { ...x, kind: e.target.value as Ind["kind"] } : x))}><option value="phone">SĐT</option><option value="account">STK</option><option value="url">Link</option></Select>
                <Input aria-label="Giá trị" value={i.value} onChange={(e) => setInds(inds.map((x, j) => j === k ? { ...x, value: e.target.value } : x))} />
                <Button type="button" variant="ghost" aria-label="Xoá" onClick={() => setInds(inds.filter((_, j) => j !== k))}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
            {inds.length < 10 && <Button type="button" size="sm" variant="outline" onClick={() => setInds([...inds, { kind: "phone", value: "" }])}><Plus className="h-4 w-4" />Thêm chỉ dấu</Button>}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Số tiền thiệt hại (nếu có)" htmlFor="amt"><Input id="amt" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
            <Field label="Ngày xảy ra" htmlFor="date"><Input id="date" type="date" value={f.occurred_on} onChange={(e) => setF({ ...f, occurred_on: e.target.value })} /></Field>
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4" checked={f.truthful} onChange={(e) => setF({ ...f, truthful: e.target.checked })} />Tôi xác nhận thông tin là trung thực. Tôi hiểu báo cáo sai sự thật có thể ảnh hưởng tới người khác.</label>
          {(err || m.error) && <ErrorBox message={err ?? m.error!.message} />}
          <div className="flex gap-2"><Button type="submit" loading={m.isPending}>{m.isPending ? "Đang gửi…" : "Gửi báo cáo"}</Button><Button type="button" variant="ghost" onClick={() => nav(-1)}>Huỷ</Button></div>
        </form>
      </Card>
    </div>
  );
}

export function MyReports() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ["myreports", page], queryFn: () => call(api.GET("/v1/me/reports", { params: { query: { page } } })) });
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Báo cáo của tôi</h1><Link to="/bao-cao"><Button size="sm"><Plus className="h-4 w-4" />Báo cáo mới</Button></Link></div>
      {q.isLoading ? <Skeleton className="h-40" /> : q.isError ? <ErrorBox message="Không tải được danh sách." onRetry={() => q.refetch()} /> :
        !q.data?.items.length ? <Empty title="Bạn chưa gửi báo cáo nào." /> : (
          <>
            {q.data.items.map((r) => (
              <Card key={r.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-2"><Badge className={REPORT_STATUS[r.status].cls}>{REPORT_STATUS[r.status].label}</Badge><span className="text-sm text-slate-500">{CHANNEL[r.channel]} · {fmtDate(r.created_at)}</span>{r.amount_lost ? <span className="text-sm text-slate-500">· Thiệt hại {fmtVnd(r.amount_lost)}</span> : null}</div>
                <p className="line-clamp-3 text-sm">{r.description}</p>
                {r.status_reason && <p className="text-sm text-slate-600">Lý do: {r.status_reason}</p>}
                <div className="flex flex-wrap gap-2">{r.indicators.map((i) => <Badge key={i.value} className={IND_STATUS[i.status].cls}>{i.display}</Badge>)}</div>
              </Card>
            ))}
            <Pager page={page} total={q.data.pagination.total} size={q.data.pagination.page_size} onPage={setPage} />
          </>
        )}
    </div>
  );
}
