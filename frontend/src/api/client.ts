// Typed API client generated from build-pack/openapi.yaml (Step 11 §2, rule 1)
import createClient, { type Middleware } from "openapi-fetch";
import type { paths, components } from "./schema";
import { API_URL } from "../lib/env";
import { deviceId } from "../lib/device";
import { supabase } from "../lib/supabase";

export type S = components["schemas"];
export type Level = S["Level"];

const auth: Middleware = {
  async onRequest({ request }) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) request.headers.set("authorization", `Bearer ${token}`);
    request.headers.set("x-device-id", deviceId());
    return request;
  },
};

export const api = createClient<paths>({ baseUrl: API_URL });
api.use(auth);

export class ApiProblem extends Error {
  constructor(public status: number, public type: string, title: string, public errors?: Record<string, string>, public retryAfter?: number) {
    super(title);
  }
}

// Unwrap an openapi-fetch result into data or a thrown ApiProblem carrying the Vietnamese title.
export async function call<T>(p: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  let r;
  try {
    r = await p;
  } catch {
    throw new ApiProblem(0, "network", "Không kết nối được máy chủ. Thử lại?");
  }
  if (r.error !== undefined || !r.response.ok) {
    const e = (r.error ?? {}) as { title?: string; type?: string; errors?: Record<string, string>; retry_after?: number };
    if (r.response.status === 401) await maybeExpired();
    throw new ApiProblem(r.response.status, e.type ?? "error", e.title ?? "Đã có lỗi xảy ra. Vui lòng thử lại.", e.errors, e.retry_after);
  }
  return r.data as T;
}

async function maybeExpired() {
  const { data } = await supabase.auth.getSession();
  if (data.session) {
    const { error } = await supabase.auth.refreshSession();
    if (error) {
      await supabase.auth.signOut();
      sessionStorage.setItem("tt.flash", "Phiên đăng nhập đã hết hạn");
    }
  }
}

export function track(name: S["EventCreate"]["name"], props?: Record<string, string | number | boolean>) {
  void api.POST("/v1/events", { body: { name, props } }).catch(() => {});
}
