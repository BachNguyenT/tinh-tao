// SCR-11 Lịch sử kiểm tra (US-14)
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { api, call, type Level } from "../api/client";
import { LevelBadge } from "../components/Verdict";
import { Button, Card, Dialog, Empty, ErrorBox, Pager, Select, Skeleton, toast } from "../components/ui";
import { KIND, LEVEL, fmtDate } from "../lib/format";

export default function History() {
  const [page, setPage] = useState(1);
  const [level, setLevel] = useState<Level | "">("");
  const [del, setDel] = useState<string | null>(null);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["mychecks", page, level], queryFn: () => call(api.GET("/v1/me/checks", { params: { query: { page, level: level || undefined } } })) });
  const rm = useMutation({ mutationFn: (id: string) => call(api.DELETE("/v1/checks/{id}", { params: { path: { id } } })), onSuccess: () => { toast.ok("Đã xoá."); setDel(null); qc.invalidateQueries({ queryKey: ["mychecks"] }); } });
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-extrabold">Lịch sử kiểm tra</h1>
        <Select aria-label="Lọc theo mức" className="w-48" value={level} onChange={(e) => { setLevel(e.target.value as Level); setPage(1); }}><option value="">Tất cả mức</option>{(Object.keys(LEVEL) as Level[]).map((l) => <option key={l} value={l}>{LEVEL[l].label}</option>)}</Select></div>
      {q.isLoading ? <Skeleton className="h-40" /> : q.isError ? <ErrorBox message="Không tải được lịch sử." onRetry={() => q.refetch()} /> :
        !q.data?.items.length ? <Empty title={level ? "Không có kết quả ở mức này." : "Chưa có lượt kiểm tra nào. Hãy thử kiểm tra một tin nhắn."}><Link to="/" className="text-brand-800 underline">Kiểm tra ngay</Link></Empty> : (
          <>
            {q.data.items.map((c) => (
              <Card key={c.id} className="flex items-center gap-3 p-4">
                <Link to={`/r/${c.id}`} className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><LevelBadge level={c.level} /><span className="text-xs text-slate-500">{KIND[c.kind]} · {fmtDate(c.created_at)}</span>{c.scam_type_name && <span className="text-xs text-slate-500">· {c.scam_type_name}</span>}</div>
                  <p className="mt-1 truncate text-sm">{c.preview}</p>
                </Link>
                <Button variant="ghost" size="sm" aria-label="Xoá kết quả" onClick={() => setDel(c.id)}><Trash2 className="h-4 w-4" /></Button>
              </Card>
            ))}
            <Pager page={page} total={q.data.pagination.total} size={q.data.pagination.page_size} onPage={setPage} />
          </>
        )}
      <Dialog open={!!del} onClose={() => setDel(null)} title="Xoá kết quả này?">
        <p className="mb-4 text-sm text-slate-600">Liên kết chia sẻ (nếu có) cũng sẽ ngừng hoạt động.</p>
        <div className="flex gap-2"><Button variant="danger" loading={rm.isPending} onClick={() => del && rm.mutate(del)}>Xoá</Button><Button variant="ghost" onClick={() => setDel(null)}>Huỷ</Button></div>
      </Dialog>
    </div>
  );
}
