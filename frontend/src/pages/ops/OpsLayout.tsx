import { NavLink, Navigate, Outlet } from "react-router-dom";
import { BarChart3, BookOpen, FileSearch, KeyRound, Megaphone, ScrollText, ShieldQuestion, Users } from "lucide-react";
import { isOps, useAuth } from "../../lib/auth";
import { cn, Empty, Skeleton } from "../../components/ui";

export default function OpsLayout() {
  const { me, session, ready } = useAuth();
  if (!ready) return <Skeleton className="h-64" />;
  if (!session) return <Navigate to="/dang-nhap?next=/ops" replace />;
  if (!isOps(me)) return <Empty title="Bạn không có quyền truy cập khu vực vận hành." />;
  const items = [
    { to: "/ops", end: true, label: "Tổng quan", icon: BarChart3 },
    { to: "/ops/bao-cao", label: "Hàng đợi báo cáo", icon: FileSearch },
    { to: "/ops/chien-dich", label: "Chiến dịch", icon: Megaphone },
    { to: "/ops/chi-dau", label: "Chỉ dấu & khiếu nại", icon: ShieldQuestion },
    { to: "/ops/thu-vien", label: "Thư viện (KB)", icon: BookOpen },
    ...(me?.role === "admin" ? [
      { to: "/ops/admin/nguoi-dung", label: "Người dùng", icon: Users },
      { to: "/ops/admin/api-keys", label: "API keys", icon: KeyRound },
      { to: "/ops/admin/nhat-ky", label: "Nhật ký hệ thống", icon: ScrollText },
    ] : []),
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Vận hành" className="flex gap-1 overflow-x-auto lg:flex-col">
        <p className="hidden px-3 pb-2 text-xs font-bold uppercase text-slate-500 lg:block">Khu vực vận hành</p>
        {items.map((i) => <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cn("flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold", isActive ? "bg-brand-700 text-white" : "text-slate-600 hover:bg-slate-100")}><i.icon className="h-4 w-4" aria-hidden />{i.label}</NavLink>)}
      </nav>
      <div className="min-w-0"><Outlet /></div>
    </div>
  );
}
