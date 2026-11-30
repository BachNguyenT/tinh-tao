import { AlertTriangle, CheckCircle2, ExternalLink, HelpCircle, ShieldAlert, ShieldX, Timer, Info } from "lucide-react";
import type { S } from "../api/client";
import { IND_STATUS, KIND, LEVEL, fmtDate } from "../lib/format";
import { Badge, Card, cn } from "./ui";

const ICON = { safe: CheckCircle2, caution: AlertTriangle, danger: ShieldAlert, scam: ShieldX, unknown: HelpCircle };

export function LevelBadge({ level }: { level: S["Level"] }) {
  return <Badge className={LEVEL[level].cls}><span className={cn("h-2 w-2 rounded-full", LEVEL[level].dot)} />{LEVEL[level].label}</Badge>;
}

export function VerdictView({ verdict, kind, preview, degraded, cached, createdAt, children }: {
  verdict: S["Verdict"]; kind: string; preview?: string | null; degraded?: boolean; cached?: boolean; createdAt?: string; children?: React.ReactNode;
}) {
  const lv = LEVEL[verdict.level];
  const Icon = ICON[verdict.level];
  return (
    <div className="space-y-4">
      {degraded && <div role="status" className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900">Chế độ dự phòng: AI tạm thời không khả dụng, kết quả dựa trên quy tắc tự động.</div>}
      <Card className={cn("overflow-hidden border-2", lv.ring)}>
        <div className={cn("flex flex-col gap-4 p-5 sm:flex-row sm:items-center", lv.bg)}>
          <div className="flex items-center gap-4">
            <Icon className={cn("h-12 w-12 shrink-0", { safe: "text-emerald-600", caution: "text-amber-600", danger: "text-orange-600", scam: "text-red-600", unknown: "text-slate-500" }[verdict.level])} aria-hidden />
            <div>
              <div className="flex flex-wrap items-center gap-2"><LevelBadge level={verdict.level} />{verdict.scam_type_name && <Badge className="bg-white/80 text-slate-700">{verdict.scam_type_name}</Badge>}</div>
              <h1 className="mt-1 text-xl font-extrabold leading-tight sm:text-2xl">{verdict.headline}</h1>
            </div>
          </div>
          {verdict.level !== "unknown" && (
            <div className="sm:ml-auto sm:text-right" aria-label={`Điểm rủi ro ${verdict.score} trên 100`}>
              <p className="text-xs font-semibold uppercase text-slate-500">Điểm rủi ro</p>
              <p className="text-3xl font-extrabold">{verdict.score}<span className="text-base font-semibold text-slate-500">/100</span></p>
            </div>
          )}
        </div>
        <div className="space-y-5 p-5">
          <p className="leading-relaxed text-slate-800">{verdict.explanation}</p>
          {verdict.cooling_off && (
            <div className="flex gap-3 rounded-xl border border-orange-300 bg-orange-50 p-4 text-orange-900"><Timer className="h-6 w-6 shrink-0" aria-hidden /><p className="font-semibold">Hãy chờ 15 phút và hỏi người thân trước khi chuyển.</p></div>
          )}
          {verdict.red_flags.length > 0 && (
            <section>
              <h2 className="mb-2 font-bold">Dấu hiệu phát hiện</h2>
              <ul className="space-y-2">
                {verdict.red_flags.map((f, i) => (
                  <li key={i} className="rounded-xl border border-slate-200 p-3">
                    <p className="flex items-start gap-2 font-semibold"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" aria-hidden />{f.label}
                      {f.source === "community" && <Badge className="ml-auto bg-violet-100 text-violet-800">Cộng đồng</Badge>}</p>
                    {f.evidence && <p className="mt-1 border-l-4 border-slate-200 pl-3 text-sm italic text-slate-600">“{f.evidence}”</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className="mb-2 font-bold">Làm gì ngay</h2>
            <ol className="list-decimal space-y-1.5 pl-5">{verdict.actions.map((a, i) => <li key={i}>{a}</li>)}</ol>
          </section>
          {verdict.verification_questions.length > 0 && (
            <section>
              <h2 className="mb-2 font-bold">Tự kiểm chứng</h2>
              <ul className="list-disc space-y-1.5 pl-5">{verdict.verification_questions.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </section>
          )}
          {verdict.indicators.length > 0 && (
            <section>
              <h2 className="mb-2 font-bold">Chỉ dấu trong nội dung</h2>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {verdict.indicators.map((i, k) => (
                  <li key={k} className="flex flex-wrap items-center gap-2 p-3 text-sm">
                    <span className="text-slate-500">{i.kind === "phone" ? "SĐT" : i.kind === "account" ? "STK" : "Tên miền"}</span>
                    <b className="font-mono">{i.display}</b>
                    <Badge className={IND_STATUS[i.status].cls}>{i.status === "reported" ? `Đã có ${i.report_count} báo cáo` : i.status === "confirmed" ? `Đã xác nhận lừa đảo · ${i.report_count} báo cáo` : IND_STATUS[i.status].label}</Badge>
                    {i.status === "cleared" && i.status_changed_at && <span className="text-xs text-slate-500">({fmtDate(i.status_changed_at)})</span>}
                    {(i.status === "reported" || i.status === "confirmed") && <a href={`#/khieu-nai?kind=${i.kind}&value=${encodeURIComponent(i.value)}`} className="ml-auto text-xs text-slate-500 underline">Báo cáo nhầm?</a>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {verdict.extracted_text && (
            <details className="rounded-xl bg-slate-50 p-3 text-sm"><summary className="cursor-pointer font-semibold">Nội dung đọc được từ ảnh</summary><p className="mt-2 whitespace-pre-wrap">{verdict.extracted_text}</p></details>
          )}
          {preview && !verdict.extracted_text && (
            <details className="rounded-xl bg-slate-50 p-3 text-sm"><summary className="cursor-pointer font-semibold">Nội dung đã kiểm tra ({KIND[kind] ?? kind})</summary><p className="mt-2 whitespace-pre-wrap break-words">{preview}</p></details>
          )}
          {children}
          <section>
            <h2 className="mb-2 font-bold">Kênh chính thức</h2>
            <ul className="space-y-1 text-sm">
              {verdict.official_channels.map((c, i) => (
                <li key={i}><a href={c.url} target={c.url.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="inline-flex items-center gap-1 text-brand-800 underline">{c.name}{c.url.startsWith("http") && <ExternalLink className="h-3 w-3" aria-hidden />}</a></li>
              ))}
            </ul>
          </section>
          <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600"><Info className="h-4 w-4 shrink-0" aria-hidden />Kết quả do AI hỗ trợ đánh giá, chỉ mang tính tham khảo. Hãy xác minh qua kênh chính thức.{cached && " (Kết quả đã lưu)"}{createdAt && ` · ${fmtDate(createdAt)}`}</p>
        </div>
      </Card>
    </div>
  );
}
