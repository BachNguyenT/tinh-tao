// SCR-37/38/39 (US-40, US-41, US-43)
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { api, call, type S } from "../../api/client";
import { Badge, Button, Card, Dialog, Empty, ErrorBox, Input, Pager, Select, Skeleton, toast } from "../../components/ui";
import { fmtDate } from "../../lib/format";
import { useAuth } from "../../lib/auth";

const ROLE: Record<string, string> = { user: "Người dùng", analyst: "Chuyên viên vận hành", admin: "Quản trị viên" };
function AdminOnly({ children }: { children: React.ReactNode }) {
  const { me } = useAuth();
  return me?.role === "admin" ? <>{children}</> : <Empty title="Chỉ quản trị viên mới truy cập được." />;
}

export function Users() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1); const [qq, setQq] = useState("");
  const q = useQuery({ queryKey: ["users", page, qq], queryFn: () => call(api.GET("/v1/admin/users", { params: { query: { page, q: qq || undefined } } })) });
  const m = useMutation({ mutationFn: (v: { id: string; role: S["Role"] }) => call(api.PATCH("/v1/admin/users/{id}", { params: { path: { id: v.id } }, body: { role: v.role } })), onSuccess: () => { toast.ok("Đã cập nhật vai trò."); qc.invalidateQueries({ queryKey: ["users"] }); }, onError: (e) => toast.err(e.message) });
  return (
    <AdminOnly><div className="space-y-4"><h1 className="text-2xl font-extrabold">Người dùng</h1>
      <Input aria-label="Tìm theo email" className="max-w-sm" placeholder="Tìm theo email hoặc tên" value={qq} onChange={(e) => { setQq(e.target.value); setPage(1); }} />
      {q.isLoading ? <Skeleton className="h-40" /> : q.isError ? <ErrorBox message={(q.error as Error).message} /> : !q.data?.items.length ? <Empty title="Không có dữ liệu." /> : (
        <Card className="divide-y divide-slate-100">{q.data.items.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center gap-3 p-3"><div className="min-w-0 flex-1"><p className="font-semibold">{u.display_name}</p><p className="truncate text-sm text-slate-500">{u.email} · {fmtDate(u.created_at)}</p></div>
            <Select aria-label={`Vai trò của ${u.email}`} className="w-56" value={u.role} onChange={(e) => m.mutate({ id: u.id, role: e.target.value as S["Role"] })}>{Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>))}</Card>
      )}
      {q.data && <Pager page={page} total={q.data.pagination.total} size={q.data.pagination.page_size} onPage={setPage} />}
    </div></AdminOnly>
  );
}

export function ApiKeys() {
  const qc = useQueryClient();
  const [name, setName] = useState(""); const [secret, setSecret] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["keys"], queryFn: () => call(api.GET("/v1/admin/api-keys")) });
  const create = useMutation({ mutationFn: () => call(api.POST("/v1/admin/api-keys", { body: { name } })), onSuccess: (k) => { setSecret(k.secret); setName(""); qc.invalidateQueries({ queryKey: ["keys"] }); } });
  const revoke = useMutation({ mutationFn: (id: string) => call(api.DELETE("/v1/admin/api-keys/{id}", { params: { path: { id } } })), onSuccess: () => { toast.ok("Đã thu hồi khoá."); qc.invalidateQueries({ queryKey: ["keys"] }); } });
  return (
    <AdminOnly><div className="space-y-4"><h1 className="text-2xl font-extrabold">API keys cho đối tác</h1>
      <Card className="flex flex-wrap items-end gap-2 p-4"><div className="flex-1"><label htmlFor="kn" className="text-sm font-semibold">Tên khoá</label><Input id="kn" value={name} onChange={(e) => setName(e.target.value)} placeholder="vd. Ví ABC — môi trường thử" /></div><Button disabled={name.trim().length < 2} loading={create.isPending} onClick={() => create.mutate()}>Tạo khoá</Button></Card>
      {create.error && <ErrorBox message={create.error.message} />}
      {q.isLoading ? <Skeleton className="h-32" /> : !q.data?.length ? <Empty title="Không có dữ liệu." /> : (
        <Card className="divide-y divide-slate-100">{q.data.map((k) => (
          <div key={k.id} className="flex flex-wrap items-center gap-3 p-3"><div className="flex-1"><p className="font-semibold">{k.name} <span className="font-mono text-xs text-slate-500">{k.prefix}…</span></p><p className="text-xs text-slate-500">Tạo {fmtDate(k.created_at)} · {k.usage_count} lượt · dùng gần nhất {fmtDate(k.last_used_at)}</p></div>
            {k.revoked_at ? <Badge className="bg-slate-200 text-slate-600">Đã thu hồi</Badge> : <Button size="sm" variant="outline" onClick={() => revoke.mutate(k.id)}>Thu hồi</Button>}</div>))}</Card>
      )}
      <Dialog open={!!secret} onClose={() => setSecret(null)} title="Khoá API (chỉ hiển thị một lần)">
        <p className="mb-2 text-sm text-slate-600">Sao chép và lưu khoá ở nơi an toàn. Bạn sẽ không xem lại được.</p>
        <code className="block break-all rounded-xl bg-slate-900 p-3 text-sm text-emerald-300">{secret}</code>
        <Button className="mt-3" onClick={async () => { await navigator.clipboard.writeText(secret ?? ""); toast.ok("Đã sao chép."); }}><Copy className="h-4 w-4" />Sao chép</Button>
      </Dialog>
    </div></AdminOnly>
  );
}

export function Audit() {
  const [page, setPage] = useState(1); const [action, setAction] = useState("");
  const q = useQuery({ queryKey: ["audit", page, action], queryFn: () => call(api.GET("/v1/admin/audit-log", { params: { query: { page, action: action || undefined } } })) });
  return (
    <AdminOnly><div className="space-y-4"><h1 className="text-2xl font-extrabold">Nhật ký hệ thống</h1>
      <Select aria-label="Hành động" className="w-64" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}><option value="">Mọi hành động</option>{["role_changed", "report_confirmed", "report_rejected", "indicator_status_changed", "appeal_approved", "appeal_rejected", "campaign_created", "campaign_published", "kb_updated", "api_key_created", "api_key_revoked", "account_deleted"].map((a) => <option key={a}>{a}</option>)}</Select>
      {q.isLoading ? <Skeleton className="h-40" /> : !q.data?.items.length ? <Empty title="Không có dữ liệu." /> : (
        <Card className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Thời gian</th><th className="p-3">Người thực hiện</th><th className="p-3">Hành động</th><th className="p-3">Đối tượng</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{q.data.items.map((a) => <tr key={a.id}><td className="p-3 whitespace-nowrap">{fmtDate(a.created_at)}</td><td className="p-3">{a.actor_name ?? "—"}</td><td className="p-3 font-mono text-xs">{a.action}</td><td className="p-3 text-xs text-slate-500">{a.target_type} {a.target_id?.slice(0, 8)}</td></tr>)}</tbody></table></Card>
      )}
      {q.data && <Pager page={page} total={q.data.pagination.total} size={q.data.pagination.page_size} onPage={setPage} />}
    </div></AdminOnly>
  );
}
