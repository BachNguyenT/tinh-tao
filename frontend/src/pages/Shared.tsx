// SCR-03 Kết quả được chia sẻ (US-15)
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, call } from "../api/client";
import { VerdictView } from "../components/Verdict";
import { Button, Empty, Skeleton } from "../components/ui";

export default function Shared() {
  const { token } = useParams();
  const q = useQuery({ queryKey: ["shared", token], queryFn: () => call(api.GET("/v1/shared/{token}", { params: { path: { token: token! } } })) });
  if (q.isLoading) return <Skeleton className="h-96" />;
  if (q.isError || !q.data) return <Empty title="Liên kết chia sẻ không tồn tại hoặc đã bị xoá."><Link to="/" className="text-brand-800 underline">Tự kiểm tra tin nhắn khác</Link></Empty>;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-900">Được chia sẻ qua <b>Tỉnh Táo</b> — trợ lý AI chống lừa đảo.</p>
      <VerdictView verdict={q.data.verdict} kind={q.data.kind} preview={q.data.preview} createdAt={q.data.created_at} />
      <Link to="/"><Button size="lg" className="w-full">Tự kiểm tra tin nhắn khác</Button></Link>
    </div>
  );
}
