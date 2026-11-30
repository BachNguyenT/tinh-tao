// SCR-08/09 Cảnh báo (US-11)
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Megaphone, TrendingUp } from "lucide-react";
import { api, call } from "../api/client";
import { Badge, Button, Card, Empty, ErrorBox, Pager, Skeleton } from "../components/ui";
import { IND_STATUS, SEVERITY, fmtDay } from "../lib/format";

export function Alerts() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ["campaigns", page], queryFn: () => call(api.GET("/v1/campaigns", { params: { query: { page } } })) });
  const t = useQuery({ queryKey: ["trends"], queryFn: () => call(api.GET("/v1/trends")) });
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><h1 className="flex items-center gap-2 text-2xl font-extrabold"><Megaphone className="h-7 w-7 text-red-600" aria-hidden />Cảnh báo lừa đảo</h1>
        <p className="mt-1 text-slate-600">Chiến dịch lừa đảo đã được đội vận hành xác minh từ báo cáo của cộng đồng.</p></div>
      {!!t.data?.length && (
        <section aria-label="Xu hướng 7 ngày"><h2 className="mb-2 flex items-center gap-2 font-bold"><TrendingUp className="h-5 w-5" aria-hidden />Xu hướng 7 ngày</h2>
          <div className="flex flex-wrap gap-2">{t.data.map((x) => <Link key={x.scam_type} to={`/thu-vien/${x.scam_type}`} className="rounded-full bg-white px-3 py-1.5 text-sm shadow-sm ring-1 ring-slate-200 hover:ring-brand-600">{x.name} <b>{x.count}</b></Link>)}</div></section>
      )}
      {q.isLoading ? <Skeleton className="h-48" /> : q.isError ? <ErrorBox message="Không tải được cảnh báo." onRetry={() => q.refetch()} /> :
        !q.data?.items.length ? <Empty title="Chưa có cảnh báo mới. Hãy quay lại sau." /> : (
          <div className="space-y-3">
            {q.data.items.map((c) => (
              <Link key={c.id} to={`/canh-bao/${c.id}`} className="block">
                <Card className="p-5 transition hover:border-red-300">
                  <div className="flex flex-wrap items-center gap-2"><Badge className={SEVERITY[c.severity].cls}>{SEVERITY[c.severity].label}</Badge>{c.scam_type_name && <Badge className="bg-slate-100 text-slate-700">{c.scam_type_name}</Badge>}<span className="text-xs text-slate-500">Cập nhật {fmtDay(c.last_seen_at)} · {c.report_count} báo cáo</span></div>
                  <h2 className="mt-2 text-lg font-bold">{c.title}</h2><p className="mt-1 line-clamp-2 text-slate-600">{c.warning}</p>
                </Card>
              </Link>
            ))}
            <Pager page={page} total={q.data.pagination.total} size={q.data.pagination.page_size} onPage={setPage} />
          </div>
        )}
    </div>
  );
}

export function AlertDetail() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ["campaign", id], queryFn: () => call(api.GET("/v1/campaigns/{id}", { params: { path: { id: id! } } })) });
  if (q.isLoading) return <Skeleton className="h-96" />;
  if (q.isError || !q.data) return <Empty title="Không tìm thấy cảnh báo."><Link to="/canh-bao" className="underline">Tất cả cảnh báo</Link></Empty>;
  const c = q.data;
  return (
    <article className="mx-auto max-w-3xl space-y-4">
      <Link to="/canh-bao" className="text-sm text-brand-800 underline">← Tất cả cảnh báo</Link>
      <div className="flex flex-wrap items-center gap-2"><Badge className={SEVERITY[c.severity].cls}>{SEVERITY[c.severity].label}</Badge>{c.scam_type_name && <Badge className="bg-slate-100 text-slate-700">{c.scam_type_name}</Badge>}<span className="text-sm text-slate-500">Xuất bản {fmtDay(c.published_at)} · {c.report_count} báo cáo</span></div>
      <h1 className="text-2xl font-extrabold sm:text-3xl">{c.title}</h1>
      <Card className="space-y-5 p-5">
        <p className="leading-relaxed">{c.warning}</p>
        <section><h2 className="mb-2 font-bold">Dấu hiệu nhận biết</h2><ul className="list-disc space-y-1 pl-5">{c.signs.map((s) => <li key={s}>{s}</li>)}</ul></section>
        <section><h2 className="mb-2 font-bold">Bạn nên làm gì</h2><ol className="list-decimal space-y-1 pl-5">{c.actions.map((s) => <li key={s}>{s}</li>)}</ol></section>
        {c.indicators.length > 0 && <section><h2 className="mb-2 font-bold">Chỉ dấu đã xác nhận</h2><div className="flex flex-wrap gap-2">{c.indicators.map((i) => <Badge key={i.value} className={IND_STATUS[i.status].cls}>{i.display}</Badge>)}</div></section>}
      </Card>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={async () => { await navigator.clipboard.writeText(`⚠️ Cảnh báo lừa đảo: ${c.title}. Xem: ${window.location.href}`); }}>Sao chép để chia sẻ</Button>
        <Link to="/"><Button>Kiểm tra một tin nhắn</Button></Link>
      </div>
    </article>
  );
}
