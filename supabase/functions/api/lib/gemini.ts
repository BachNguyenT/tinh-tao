// Gemini client with model fallback (D-07, Step 11 §11)
const KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
export const PRIMARY = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.5-flash-lite";
export const FALLBACK = Deno.env.get("GEMINI_FALLBACK_MODEL") ?? "gemini-3.1-flash-lite";
const EMBED_MODEL = "gemini-embedding-001";
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
let lastFail = 0;
export const aiAvailable = () => !!KEY && Date.now() - lastFail > 60_000;
export const aiConfigured = () => !!KEY;

class AiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

async function call(model: string, method: string, body: unknown, timeoutMs: number) {
  const r = await fetch(`${BASE}/${model}:${method}?key=${KEY}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw new AiError(r.status, `${model} ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return await r.json();
}

// deno-lint-ignore no-explicit-any
export async function generate(body: any, timeoutMs = 20_000): Promise<{ data: any; model: string }> {
  if (!KEY) throw new AiError(503, "no key");
  let last: unknown;
  // primary, primary again after a short backoff on 429/5xx, then the fallback model (D-07, D-31)
  for (const [i, model] of [PRIMARY, PRIMARY, FALLBACK].entries()) {
    if (i === 1 && !(last instanceof AiError && (last.status === 429 || last.status >= 500))) continue;
    if (i === 1) await new Promise((r) => setTimeout(r, 700));
    try {
      const data = await call(model, "generateContent", body, timeoutMs);
      return { data, model };
    } catch (e) {
      last = e;
      console.error(JSON.stringify({ level: "warn", msg: "ai_call_failed", model, err: String(e).slice(0, 200) }));
    }
  }
  lastFail = Date.now();
  throw last;
}

// deno-lint-ignore no-explicit-any
export function textOf(data: any): string {
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  // deno-lint-ignore no-explicit-any
  return parts.filter((p: any) => typeof p.text === "string" && !p.thought).map((p: any) => p.text).join("");
}

// deno-lint-ignore no-explicit-any
export async function generateJson<T>(system: string, parts: any[], schema: unknown, temperature = 0.2, timeoutMs = 20_000): Promise<{ value: T; model: string }> {
  const { data, model } = await generate({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts }],
    generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature, maxOutputTokens: 2048 },
  }, timeoutMs);
  const t = textOf(data);
  try {
    return { value: JSON.parse(t) as T, model };
  } catch {
    const m = t.match(/\{[\s\S]*\}/);
    if (m) return { value: JSON.parse(m[0]) as T, model };
    throw new AiError(502, "bad json");
  }
}

export async function embed(text: string, taskType: "RETRIEVAL_QUERY" | "RETRIEVAL_DOCUMENT" | "SEMANTIC_SIMILARITY" | "CLUSTERING" = "RETRIEVAL_QUERY"): Promise<number[] | null> {
  if (!KEY || !text.trim()) return null;
  try {
    const d = await call(EMBED_MODEL, "embedContent", {
      content: { parts: [{ text: text.slice(0, 8000) }] }, taskType, outputDimensionality: 768,
    }, 10_000);
    const v: number[] = d?.embedding?.values;
    if (!Array.isArray(v) || v.length !== 768) return null;
    const norm = Math.sqrt(v.reduce((a, x) => a + x * x, 0)) || 1;
    return v.map((x) => x / norm);
  } catch (e) {
    console.error(JSON.stringify({ level: "warn", msg: "embed_failed", err: String(e).slice(0, 200) }));
    return null;
  }
}
export const vec = (v: number[]) => `[${v.join(",")}]`;
