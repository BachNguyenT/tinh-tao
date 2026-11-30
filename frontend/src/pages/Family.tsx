// SCR-50 Gia đình (US-18, R2) + SCR-51 Luyện tập (US-19, R2)
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, GraduationCap, Users, XCircle } from "lucide-react";
import { api, call, type S } from "../api/client";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Skeleton, toast } from "../components/ui";

export function Family() {
  const qc = useQueryClient();
  const [name, setName] = useState("Gia đình tôi");
  const [code, setCode] = useState("");
  const q = useQuery({ queryKey: ["circles"], queryFn: () => call(api.GET("/v1/me/circles")) });
  const inv = () => qc.invalidateQueries({ queryKey: ["circles"] });
  const create = useMutation({ mutationFn: () => call(api.POST("/v1/circles", { body: { name } })), onSuccess: inv });
  const join = useMutation({ mutationFn: () => call(api.POST("/v1/circles/join", { body: { code: code.trim() } })), onSuccess: (c) => { toast.ok(`Đã tham gia nhóm ${c.name}.`); setCode(""); inv(); } });
  const role = useMutation({ mutationFn: (v: { id: string; role: "guardian" | "protected" }) => call(api.PATCH("/v1/circles/{id}/members/me", { params: { path: { id: v.id } }, body: { role: v.role } })), onSuccess: inv });
  const leave = useMutation({ mutationFn: (id: string) => call(api.DELETE("/v1/circles/{id}/members/me", { params: { path: { id } } })), onSuccess: inv });
  const refresh = useMutation({ mutationFn: (id: string) => call(api.POST("/v1/circles/{id}/invite", { params: { path: { id } } })), onSuccess: inv });
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Users className="h-7 w-7 text-brand-700" aria-hidden />Gia đình</h1>
      <p className="text-slate-600">Kết nối với bố mẹ, ông bà. Khi người được bảo vệ gặp nội dung <b>Nguy hiểm/Lừa đảo</b> hoặc mở trang Khẩn cấp, người giám hộ nhận thông báo ngay (không kèm nội dung tin nhắn).</p>
      {q.isLoading ? <Skeleton className="h-32" /> : q.isError ? <ErrorBox message="Không tải được dữ liệu." /> : !q.data?.length ? <Empty title="Bạn chưa tham gia nhóm gia đình nào." /> :
        q.data.map((c: S["Circle"]) => (
          <Card key={c.id} className="space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">{c.name}</h2><Badge className="bg-brand-50 text-brand-800">Bạn: {c.my_role === "guardian" ? "Người giám hộ" : "Được bảo vệ"}</Badge></div>
            {c.invite_code && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-sm">Mã mời: <b className="font-mono text-lg tracking-widest">{c.invite_code}</b><span className="text-slate-500">(hết hạn {new Date(c.invite_expires_at!).toLocaleDateString("vi-VN")})</span>
                <Button size="sm" variant="outline" onClick={async () => { await navigator.clipboard.writeText(c.invite_code!); toast.ok("Đã sao chép mã."); }}><Copy className="h-4 w-4" />Sao chép</Button>
                <Button size="sm" variant="ghost" onClick={() => refresh.mutate(c.id)}>Tạo mã mới</Button></div>
            )}
            <ul className="divide-y divide-slate-100">{c.members.map((m) => <li key={m.user_id} className="flex justify-between py-2 text-sm"><span>{m.display_name}</span><span className="text-slate-500">{m.role === "guardian" ? "Người giám hộ" : "Được bảo vệ"}</span></li>)}</ul>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => role.mutate({ id: c.id, role: c.my_role === "guardian" ? "protected" : "guardian" })}>Chuyển sang {c.my_role === "guardian" ? "\"Được bảo vệ\"" : "\"Người giám hộ\""}</Button>
              <Button size="sm" variant="ghost" onClick={() => leave.mutate(c.id)}>Rời nhóm</Button>
            </div>
          </Card>
        ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="space-y-3 p-5"><h2 className="font-bold">Tạo nhóm mới</h2><Field label="Tên nhóm" htmlFor="cn"><Input id="cn" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field><Button loading={create.isPending} onClick={() => create.mutate()}>Tạo nhóm</Button></Card>
        <Card className="space-y-3 p-5"><h2 className="font-bold">Tham gia bằng mã mời</h2><Field label="Mã 6 ký tự" htmlFor="code"><Input id="code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono tracking-widest" /></Field>
          {join.error && <ErrorBox message={join.error.message} />}<Button loading={join.isPending} disabled={code.length !== 6} onClick={() => join.mutate()}>Tham gia</Button></Card>
      </div>
    </div>
  );
}

export function Training() {
  const [round, setRound] = useState<S["TrainingRound"] | null>(null);
  const [result, setResult] = useState<S["TrainingResult"] | null>(null);
  const [n, setN] = useState(0);
  const stats = useQuery({ queryKey: ["tstats"], queryFn: () => call(api.GET("/v1/me/training/stats")) });
  const gen = useMutation({ mutationFn: () => call(api.POST("/v1/training/rounds")), onSuccess: (r) => { setRound(r); setResult(null); setN((x) => x + 1); } });
  const ans = useMutation({ mutationFn: (v: boolean) => call(api.POST("/v1/training/rounds/{id}/answer", { params: { path: { id: round!.id } }, body: { is_scam: v } })), onSuccess: (r) => { setResult(r); stats.refetch(); } });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><GraduationCap className="h-7 w-7 text-brand-700" aria-hidden />Luyện tập nhận diện</h1>
      {stats.data && <p className="text-sm text-slate-600">Đã trả lời {stats.data.answered} · Đúng {stats.data.correct} · Chuỗi tốt nhất {stats.data.best_streak}</p>}
      {!round ? (
        <Card className="space-y-4 p-6 text-center"><p>Sẵn sàng luyện tập? 10 tình huống, mỗi tình huống 1 câu trả lời.</p><Button loading={gen.isPending} onClick={() => gen.mutate()}>{gen.isPending ? "AI đang tạo tình huống…" : "Bắt đầu"}</Button>
          {gen.error && <ErrorBox message="Không tạo được tình huống, thử lại." />}</Card>
      ) : (
        <Card className="space-y-4 p-6">
          <p className="text-sm text-slate-500">Tình huống {n}/10 · Kênh: {round.channel}</p>
          <blockquote className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4">{round.scenario}</blockquote>
          {!result ? (
            <div className="grid grid-cols-2 gap-3"><Button variant="danger" loading={ans.isPending} onClick={() => ans.mutate(true)}>Lừa đảo</Button><Button className="bg-emerald-600 hover:bg-emerald-700" loading={ans.isPending} onClick={() => ans.mutate(false)}>An toàn</Button></div>
          ) : (
            <div className="space-y-3">
              <p className={`flex items-center gap-2 text-lg font-bold ${result.correct ? "text-emerald-700" : "text-red-700"}`}>{result.correct ? <CheckCircle2 aria-hidden /> : <XCircle aria-hidden />}{result.correct ? "Chính xác!" : "Chưa đúng."} Đây là tin {result.is_scam ? "lừa đảo" : "an toàn"}.</p>
              <p className="text-slate-700">{result.explanation}</p><p className="text-sm text-slate-500">Chuỗi đúng hiện tại: {result.streak}</p>
              {n < 10 ? <Button loading={gen.isPending} onClick={() => gen.mutate()}>{gen.isPending ? "AI đang tạo tình huống…" : "Tình huống tiếp theo"}</Button> : <Button onClick={() => { setRound(null); setN(0); }}>Hoàn thành — luyện lại</Button>}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
