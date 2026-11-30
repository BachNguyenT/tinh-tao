import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App, { ErrorBoundary } from "./App";
import { AuthProvider } from "./lib/auth";
import { Toaster } from "./components/ui";
import "./index.css";

// Supabase recovery links land as "#access_token=…&type=recovery"; route them to the reset screen.
if (/^#access_token=.*type=recovery/.test(window.location.hash)) window.location.hash = "#/dat-lai-mat-khau" + window.location.hash;

const qc = new QueryClient({ defaultOptions: { queries: { retry: (n, e: unknown) => n < 1 && !((e as { status?: number })?.status && (e as { status: number }).status < 500), refetchOnWindowFocus: false, staleTime: 15_000 } } });
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <App />
          <Toaster />
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
