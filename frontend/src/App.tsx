import { Component, type ReactNode } from "react";
import { createHashRouter, Navigate, RouterProvider, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import { Empty, Skeleton, Button } from "./components/ui";
import { useAuth } from "./lib/auth";
import CheckHome from "./pages/CheckHome";
import Result from "./pages/Result";
import Shared from "./pages/Shared";
import Transfer from "./pages/Transfer";
import Assistant from "./pages/Assistant";
import { ReportForm, MyReports } from "./pages/Report";
import { Alerts, AlertDetail } from "./pages/Alerts";
import History from "./pages/History";
import { Emergency, Library, LibraryDetail, Notifications, Appeal, NotFound } from "./pages/Static";
import { SignIn, SignUp, Forgot, ResetPassword, Account } from "./pages/Auth";
import { Terms, Privacy, About, ApiDocs } from "./pages/legal/Legal";
import { Family, Training } from "./pages/Family";
import OpsLayout from "./pages/ops/OpsLayout";
import Dashboard from "./pages/ops/Dashboard";
import Queue from "./pages/ops/Queue";
import { Campaigns, CampaignEditor } from "./pages/ops/Campaigns";
import { Indicators, KbEditor } from "./pages/ops/Registry";
import { Users, ApiKeys, Audit } from "./pages/ops/Admin";

function RequireAuth({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Skeleton className="h-64" />;
  if (!session) return <Navigate to={`/dang-nhap?next=${encodeURIComponent(loc.pathname + loc.search)}${loc.pathname.startsWith("/bao-cao") ? "&msg=report" : ""}`} replace />;
  return <>{children}</>;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() {
    return this.state.err ? (
      <div className="p-8"><Empty title="Đã có lỗi xảy ra. Vui lòng thử lại."><Button onClick={() => { this.setState({ err: false }); window.location.hash = "#/"; }}>Về trang chủ</Button></Empty></div>
    ) : this.props.children;
  }
}
const A = (el: ReactNode) => <RequireAuth>{el}</RequireAuth>;

const router = createHashRouter([{
  element: <Layout />, errorElement: <div className="p-8"><Empty title="Đã có lỗi xảy ra. Vui lòng thử lại."><a href="#/" className="underline">Về trang chủ</a></Empty></div>,
  children: [
    { path: "/", element: <CheckHome /> },
    { path: "/r/:id", element: <Result /> },
    { path: "/s/:token", element: <Shared /> },
    { path: "/chuyen-tien", element: <Transfer /> },
    { path: "/hoi", element: <Assistant /> },
    { path: "/bao-cao", element: A(<ReportForm />) },
    { path: "/bao-cao-cua-toi", element: A(<MyReports />) },
    { path: "/canh-bao", element: <Alerts /> },
    { path: "/canh-bao/:id", element: <AlertDetail /> },
    { path: "/lich-su", element: A(<History />) },
    { path: "/khan-cap", element: <Emergency /> },
    { path: "/thu-vien", element: <Library /> },
    { path: "/thu-vien/:slug", element: <LibraryDetail /> },
    { path: "/thong-bao", element: A(<Notifications />) },
    { path: "/khieu-nai", element: <Appeal /> },
    { path: "/dang-nhap", element: <SignIn /> },
    { path: "/dang-ky", element: <SignUp /> },
    { path: "/quen-mat-khau", element: <Forgot /> },
    { path: "/dat-lai-mat-khau", element: <ResetPassword /> },
    { path: "/tai-khoan", element: A(<Account />) },
    { path: "/gia-dinh", element: A(<Family />) },
    { path: "/luyen-tap", element: A(<Training />) },
    { path: "/dieu-khoan", element: <Terms /> },
    { path: "/quyen-rieng-tu", element: <Privacy /> },
    { path: "/gioi-thieu", element: <About /> },
    { path: "/api", element: <ApiDocs /> },
    { path: "/ops", element: <OpsLayout />, children: [
      { index: true, element: <Dashboard /> },
      { path: "bao-cao", element: <Queue /> },
      { path: "chien-dich", element: <Campaigns /> },
      { path: "chien-dich/:id", element: <CampaignEditor /> },
      { path: "chi-dau", element: <Indicators /> },
      { path: "thu-vien", element: <KbEditor /> },
      { path: "admin/nguoi-dung", element: <Users /> },
      { path: "admin/api-keys", element: <ApiKeys /> },
      { path: "admin/nhat-ky", element: <Audit /> },
    ] },
    { path: "*", element: <NotFound /> },
  ],
}]);

export default function App() { return <RouterProvider router={router} />; }
