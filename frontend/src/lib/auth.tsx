import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { api, call, type S } from "../api/client";

interface AuthCtx { session: Session | null; me: S["Me"] | null; ready: boolean; signOut: () => Promise<void> }
const Ctx = createContext<AuthCtx>({ session: null, me: null, ready: false, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); qc.invalidateQueries(); });
    return () => data.subscription.unsubscribe();
  }, [qc]);
  const meQ = useQuery({ queryKey: ["me", session?.user.id], enabled: !!session, queryFn: () => call(api.GET("/v1/me")) });
  return (
    <Ctx.Provider value={{ session, me: meQ.data ?? null, ready: ready && (!session || !meQ.isLoading), signOut: async () => { await supabase.auth.signOut(); qc.clear(); } }}>
      {children}
    </Ctx.Provider>
  );
}
export const useAuth = () => useContext(Ctx);
export const isOps = (me: S["Me"] | null) => me?.role === "analyst" || me?.role === "admin";
