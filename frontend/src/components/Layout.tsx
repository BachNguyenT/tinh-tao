import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell, BookOpen, Bot, Home, Menu, Siren, ShieldCheck, Megaphone, Wallet, LogIn, X, History, FileWarning, Users, GraduationCap, UserCog, LayoutDashboard, LogOut } from "lucide-react";
import { api, call, track } from "../api/client";
import { isOps, useAuth } from "../lib/auth";
import { cn, toast } from "./ui";

const NAV = [
  { to: "/", label: "Kiểm tra", icon: Home, end: true },
  { to: "/chuyen-tien", label: "Chuyển tiền", icon: Wallet },
  { to: "/hoi", label: "Trợ lý", icon: Bot },
  { to: "/canh-bao", label: "Cảnh báo", icon: Megaphone },
  { to: "/thu-vien", label: "Thư viện", icon: BookOpen },
];

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-extrabold text-brand-800">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-700 text-white"><ShieldCheck className="h-5 w-5" aria-hidden /></span>
      <span className="text-lg tracking-tight">Tỉnh Táo</span>
    </Link>
  );
}

function UserMenu({ onNavigate }: { onNavigate?: () => void }) {
  const { me, session, signOut } = useAuth();
  const nav = useNavigate();
  const items = [
    { to: "/lich-su", label: "Lịch sử kiểm tra", icon: History },
    { to: "/bao-cao-cua-toi", label: "Báo cáo của tôi", icon: FileWarning },
    { to: "/gia-dinh", label: "Gia đình", icon: Users },
    { to: "/luyen-tap", label: "Luyện tập nhận diện", icon: GraduationCap },
    { to: "/tai-khoan", label: "Tài khoản", icon: UserCog },
  ];
  if (!session) return (
    <Link to="/dang-nhap" onClick={onNavigate} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-50"><LogIn className="h-4 w-4" />Đăng nhập</Link>
  );
  return (
    <div className="flex flex-col">
      <p className="px-3 pb-2 text-xs text-slate-500">Xin chào, <b className="text-slate-800">{me?.display_name ?? "bạn"}</b></p>
      {isOps(me) && <Link to="/ops" onClick={onNavigate} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-50"><LayoutDashboard className="h-4 w-4" />Khu vực vận hành</Link>}
      {items.map((i) => <Link key={i.to} to={i.to} onClick={onNavigate} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-100"><i.icon className="h-4 w-4 text-slate-500" />{i.label}</Link>)}
      <button onClick={async () => { await signOut(); onNavigate?.(); nav("/"); toast.ok("Đã đăng xuất."); }} className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100"><LogOut className="h-4 w-4 text-slate-500" />Đăng xuất</button>
    </div>
  );
}

function BellLink() {
  const { session } = useAuth();
  const q = useQuery({ queryKey: ["notifications"], enabled: !!session, refetchInterval: 60_000, queryFn: () => call(api.GET("/v1/me/notifications")) });
  if (!session) return null;
  const n = q.data?.unread ?? 0;
  return (
    <Link to="/thong-bao" aria-label={`Thông báo${n ? `, ${n} chưa đọc` : ""}`} className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100">
      <Bell className="h-5 w-5" />
      {n > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}

export function HealthBanner() {
  const q = useQuery({ queryKey: ["health"], staleTime: 60_000, queryFn: () => call(api.GET("/v1/health")) });
  if (q.isError) return <div role="status" className="bg-slate-800 px-4 py-2 text-center text-sm text-white">Hệ thống đang bảo trì, vui lòng quay lại sau ít phút.</div>;
  if (q.data && !q.data.ai.available) return <div role="status" className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">AI đang bận — kết quả có thể chỉ dựa trên dấu hiệu tự động.</div>;
  return null;
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); setUserOpen(false); track("page_view", { path: loc.pathname.replace(/[0-9a-f-]{36}|[A-Za-z0-9_-]{22,}/g, ":id") }); }, [loc.pathname]);
  useEffect(() => { const f = sessionStorage.getItem("tt.flash"); if (f) { sessionStorage.removeItem("tt.flash"); toast.err(f); } }, [loc.pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Bỏ qua tới nội dung</a>
      <HealthBanner />
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Logo />
          <nav aria-label="Chính" className="ml-4 hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("rounded-xl px-3 py-2 text-sm font-semibold", isActive ? "bg-brand-50 text-brand-800" : "text-slate-600 hover:text-slate-900")}>{n.label}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Link to="/khan-cap" className="flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-sm font-bold text-white shadow-sm hover:bg-red-700"><Siren className="h-4 w-4" aria-hidden />Khẩn cấp</Link>
            <BellLink />
            <div className="relative hidden md:block">
              <button aria-expanded={userOpen} aria-label="Tài khoản" onClick={() => setUserOpen((v) => !v)} className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"><Menu className="h-5 w-5" /></button>
              {userOpen && <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"><UserMenu onNavigate={() => setUserOpen(false)} /></div>}
            </div>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 md:pb-12"><Outlet /></main>
      <footer className="border-t border-slate-200 bg-white pb-24 md:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-slate-500 md:flex-row md:items-center md:justify-between">
          <p>© 2026 Tỉnh Táo · Kết quả do AI hỗ trợ, chỉ mang tính tham khảo. Hãy xác minh qua kênh chính thức.</p>
          <nav aria-label="Chân trang" className="flex flex-wrap gap-4">
            <Link to="/gioi-thieu" className="hover:text-slate-800">Giới thiệu</Link>
            <Link to="/dieu-khoan" className="hover:text-slate-800">Điều khoản</Link>
            <Link to="/quyen-rieng-tu" className="hover:text-slate-800">Quyền riêng tư</Link>
            <Link to="/api" className="hover:text-slate-800">API cho đối tác</Link>
            <Link to="/khieu-nai" className="hover:text-slate-800">Khiếu nại báo cáo nhầm</Link>
          </nav>
        </div>
      </footer>
      <nav aria-label="Điều hướng nhanh" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white md:hidden">
        {NAV.slice(0, 4).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold", isActive ? "text-brand-700" : "text-slate-500")}>
            <n.icon className="h-5 w-5" aria-hidden />{n.label}
          </NavLink>
        ))}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-slate-500"><Menu className="h-5 w-5" aria-hidden />Thêm</button>
      </nav>
      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 md:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Menu">
            <div className="mb-2 flex justify-between"><b>Menu</b><button aria-label="Đóng" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
            <Link to="/thu-vien" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-100"><BookOpen className="h-4 w-4 text-slate-500" />Thư viện thủ đoạn</Link>
            <UserMenu onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
