// AI quality evaluation (D-21): accuracy on a labelled scam/legit set through the live API.
// scam → expected level danger|scam; legit → expected safe|caution (unknown counts as wrong).
// Usage: SUPABASE_URL=… SUPABASE_ANON_KEY=… deno run -A eval/run.ts
const U = Deno.env.get("SUPABASE_URL")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const tok = (await (await fetch(`${U}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "content-type": "application/json" }, body: JSON.stringify({ email: "giamkhao.user@example.com", password: "TinhTao@2026" }) })).json()).access_token;
const data: { label: "scam" | "legit"; text: string }[] = JSON.parse(await Deno.readTextFile(new URL("./dataset.json", import.meta.url)));
let tp = 0, tn = 0, fp = 0, fn = 0; const lat: number[] = []; const rows: string[] = [];
for (const [i, d] of data.entries()) {
  let j: any = null;
  for (let attempt = 0; attempt < 2 && !j?.level; attempt++) {
    try {
      const r = await fetch(`${U}/functions/v1/api/v1/checks`, { method: "POST", signal: AbortSignal.timeout(45_000), headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" }, body: JSON.stringify({ kind: "text", content: d.text + ` (#eval ${Date.now()})` }) });
      j = await r.json();
    } catch (e) { console.error(`item ${i + 1} attempt ${attempt + 1}: ${e}`); }
  }
  if (!j?.level) { rows.push(`${i + 1}\t${d.label}\tERROR`); d.label === "scam" ? fn++ : fp++; continue; }
  const high = ["danger", "scam"].includes(j.level);
  if (d.label === "scam") high ? tp++ : fn++; else (!high && j.level !== "unknown") ? tn++ : fp++;
  lat.push(j.latency_ms);
  console.log(`${i + 1}/${data.length} ${d.label} → ${j.level} (${j.engine}, ${j.latency_ms}ms)`);
  rows.push(`${i + 1}\t${d.label}\t${j.level}\t${j.score}\t${j.engine}\t${j.latency_ms}ms\t${d.text.slice(0, 50)}`);
  await new Promise((res) => setTimeout(res, 2100)); // stay under 30/min per user
}
lat.sort((a, b) => a - b);
const n = data.length, acc = (tp + tn) / n;
const out = { n, accuracy: +acc.toFixed(3), precision: +(tp / Math.max(1, tp + fp)).toFixed(3), recall: +(tp / Math.max(1, tp + fn)).toFixed(3), tp, tn, fp, fn,
  latency_median_ms: lat[Math.floor(n / 2)], latency_p95_ms: lat[Math.floor(n * 0.95)], date: new Date().toISOString() };
console.log(rows.join("\n")); console.log(JSON.stringify(out, null, 2));
await Deno.writeTextFile(new URL("./results.json", import.meta.url), JSON.stringify({ summary: out, rows }, null, 2));
