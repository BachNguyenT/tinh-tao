// SCR-30 Tổng quan vận hành (US-34)
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, call } from "../../api/client";
import { Card, Empty, ErrorBox, Skeleton, Tabs } from "../../components/ui";
import { LEVEL } from "../../lib/format";

const pct = (x: number) => `${Math.round(x * 100)}%`;
export default function Dashboard() {
  const [days, setDays] = useState<"7" | "30">("7");
  const q = useQuery({ queryKey: ["metrics", days], queryFn: () => call(api.GET("/v1/ops/metrics", { params: { query: { days: Number(days) as 7 | 30 } } })) });
  const m = q.data;
  const kpis = m ? [
    { l: "Weekly Scam Stops (North Star)", v: m.weekly_scam_stops, hint: "7 ngày gần nhất" },
    { l: "Lượt kiểm tra", v: m.checks }, { l: "Tỷ lệ rủi ro cao", v: pct(m.high_risk_rate) }, { l: "Lần dừng lại", v: m.scam_stops },
    { l: "Báo cáo mới", v: m.reports }, { l: "Thời gian xử lý (trung vị)", v: m.median_triage_hours == null ? "—" : `${m.median_triage_hours.toFixed(1)} giờ` },
    { l: "Tỷ lệ chế độ dự phòng", v: pct(m.degraded_rate) }, { l: "Phản hồi \"Sai\" (mức cao)", v: pct(m.wrong_feedback_rate) },
  ] : [];
  const max = Math.max(1, ...(m?.by_day ?? []).map((d) => d.safe + d.caution + d.danger + d.scam + d.unknown));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-extrabold">Tổng quan vận hành</h1>
        <div className="w-56"><Tabs label="Khoảng thời gian" value={days} onChange={setDays} items={[{ value: "7", label: "7 ngày" }, { value: "30", label: "30 ngày" }]} /></div></div>
      {q.isLoading ? <Skeleton className="h-64" /> : q.isError ? <ErrorBox message="Không tải được số liệu." onRetry={() => q.refetch()} /> : !m ? null : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{kpis.map((k, i) => <Card key={k.l} className={`p-4 ${i === 0 ? "border-brand-600 bg-brand-50" : ""}`}><p className="text-xs font-semibold text-slate-500">{k.l}</p><p className="mt-1 text-2xl font-extrabold">{k.v}</p>{k.hint && <p className="text-xs text-slate-500">{k.hint}</p>}</Card>)}</div>
          {m.checks === 0 ? <Empty title="Chưa có dữ liệu trong khoảng thời gian này." /> : (
            <Card className="p-5">
              <h2 className="mb-1 font-bold">Lượt kiểm tra theo ngày và mức rủi ro</h2>
              <div className="mb-3 flex flex-wrap gap-3 text-xs">{(["scam", "danger", "caution", "safe", "unknown"] as const).map((l) => <span key={l} className="flex items-center gap-1"><span className={`h-3 w-3 rounded-sm ${LEVEL[l].dot}`} />{LEVEL[l].label}</span>)}</div>
              <div className="flex h-48 items-end gap-1" role="img" aria-label="Biểu đồ lượt kiểm tra theo ngày">
                {m.by_day.map((d) => {
                  const tot = d.safe + d.caution + d.danger + d.scam + d.unknown;
                  return (
                    <div key={d.date} className="group flex flex-1 flex-col justify-end" title={`${d.date}: ${tot} lượt`}>
                      <div className="flex w-full flex-col-reverse overflow-hidden rounded-t" style={{ height: `${(tot / max) * 100}%` }}>
                        {(["safe", "caution", "danger", "scam", "unknown"] as const).map((l) => d[l] ? <div key={l} className={LEVEL[l].dot} style={{ height: `${(d[l] / tot) * 100}%` }} /> : null)}
                      </div>
                      <span className="mt-1 hidden text-center text-[10px] text-slate-500 sm:block">{d.date.slice(8)}/{d.date.slice(5, 7)}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
          {m.top_types.length > 0 && (
            <Card className="p-5"><h2 className="mb-3 font-bold">Thủ đoạn phổ biến</h2>
              <ul className="space-y-2">{m.top_types.map((t) => <li key={t.scam_type}><div className="flex justify-between text-sm"><span>{t.name}</span><b>{t.count}</b></div><div className="mt-1 h-2 rounded bg-slate-100"><div className="h-2 rounded bg-brand-600" style={{ width: `${(t.count / m.top_types[0].count) * 100}%` }} /></div></li>)}</ul></Card>
          )}
        </>
      )}
    </div>
  );
}
