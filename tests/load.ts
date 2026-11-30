// Light load test (Step 25): 20 virtual users × 15 requests on public non-AI endpoints; reports p50/p95 and errors.
const API = Deno.env.get("SUPABASE_URL")! + "/functions/v1/api";
const paths = ["/v1/health", "/v1/campaigns", "/v1/scam-types", "/v1/trends", "/v1/indicators/lookup?kind=url&value=vcb-xacthuc.example"];
const lat: number[] = []; let errors = 0;
await Promise.all(Array.from({ length: 20 }, async (_, u) => {
  for (let i = 0; i < 15; i++) {
    const t0 = performance.now();
    const r = await fetch(API + paths[(u + i) % paths.length]).catch(() => null);
    if (!r || !r.ok) errors++; else await r.arrayBuffer();
    lat.push(performance.now() - t0);
  }
}));
lat.sort((a, b) => a - b);
const q = (p: number) => Math.round(lat[Math.floor(lat.length * p)]);
console.log(JSON.stringify({ requests: lat.length, errors, p50_ms: q(0.5), p95_ms: q(0.95), max_ms: Math.round(lat[lat.length - 1]) }));
