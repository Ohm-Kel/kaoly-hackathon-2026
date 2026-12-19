/**
 * Signs in as the president (one click, no password), then reads.
 * Read-only smoke test of the intelligence APIs. Writes nothing to the database.
 * Run: node scripts/data/smoke_test.mjs https://the-public-url
 */
import { readFileSync } from "node:fs";

const base = process.argv[2]?.replace(/\/$/, "");
if (!base) { console.error("Usage: node scripts/data/smoke_test.mjs <public URL>"); process.exit(2); }
const load = (f) => JSON.parse(readFileSync(new URL(`../../web/data/${f}`, import.meta.url), "utf8"));
const expected = new Map(load("visits.json").map((v) => [v.id, v]));
let failed = 0, warned = 0;

const entered = await fetch(`${base}/api/connexion`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ role: "direction" }) });
const cookie = entered.headers.get("set-cookie")?.split(";")[0];
if (!cookie) { console.error("Could not sign in", entered.status); process.exit(1); }

async function call(path, body) {
  const started = Date.now();
  const res = await fetch(`${base}${path}`, {
    signal: AbortSignal.timeout(20000), headers: { cookie },
    ...(body !== undefined && { method: "POST", headers: { "content-type": "application/json", cookie }, body: typeof body === "string" ? body : JSON.stringify(body) }),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* reported by the checks */ }
  return { status: res.status, json, ms: Date.now() - started };
}
async function test(name, path, body, status, checks = () => ({})) {
  let problems = [], r = { status: "-", ms: "-" };
  try {
    r = await call(path, body);
    if (r.status !== status) problems.push(`status ${r.status}, expected ${status} ${JSON.stringify(r.json)?.slice(0, 120)}`);
    else if (status >= 400) { if (typeof r.json?.error !== "string" || !r.json.error) problems.push("no error message"); }
    else problems = Object.entries(checks(r.json)).filter(([, ok]) => !ok).map(([k]) => k);
  } catch (e) { problems.push(e.message); }
  if (problems.length) failed++;
  console.log(`${problems.length ? "FAIL" : "ok  "} ${name} [${r.status}, ${r.ms} ms]${problems.length ? `\n     ${problems.join("\n     ")}` : ""}`);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const matches = (v) => { const e = expected.get(v.id); return e && same(v.history, e.history) && same(v.preflight, e.preflight) && same(v.customer, e.customer) && same(v.contract, e.contract); };

await test("list: 190 visits", "/api/interventions", undefined, 200, (j) => ({
  "snapshotDate is 2026-12-01": j.snapshotDate === "2026-12-01", "190 visits": j.interventions?.length === 190,
  "143 Paris, 47 Lyon": j.interventions?.filter((v) => v.branch === "Paris").length === 143,
  "every visit equals our data": j.interventions?.every(matches),
}));
for (const [city, id] of [["Paris", "PLAN-2026-0008"], ["Lyon", "PLAN-2026-0180"]])
  await test(`visit: ${city}`, `/api/interventions/${id}`, undefined, 200, (j) => ({ id: j.id === id, branch: j.branch === city, "equals our data": matches(j) }));
await test("visit: unknown ID", "/api/interventions/PLAN-0000", undefined, 404);

await test("preflight: Paris, probably done", "/api/preflight?visitId=PLAN-2026-0008", undefined, 200, (j) => ({
  to_check: j.preflight?.necessity.status === "to_check", "cites the repair": j.preflight?.necessity.evidence.includes("INT-IDF-2026-18135"),
  "cites the invoice": j.preflight?.necessity.evidence.includes("FA2026-013806"), "stock not confirmed": j.stockConfirmed === false,
}));
await test("preflight: Paris, part and open point", "/api/preflight?visitId=PLAN-2026-0037", undefined, 200, (j) => ({
  needed: j.preflight?.necessity.status === "needed", "5 in Gennevilliers": j.preflight?.parts[0].stock.some((s) => s.place === "Magasin Gennevilliers" && s.qty === 5),
  "open point": j.preflight?.concerns[0]?.sourceId === "INT-IDF-2026-06722",
}));
await test("preflight: Lyon", "/api/preflight?visitId=PLAN-2026-0055", undefined, 200, (j) => ({
  needed: j.preflight?.necessity.status === "needed", part: j.preflight?.parts[0].ref === "REGUL-POL-100", "open point": j.preflight?.concerns[0]?.sourceId === "LY26-0936",
}));
await test("preflight: unknown ID", "/api/preflight?visitId=NOPE", undefined, 404);
await test("preflight: no ID", "/api/preflight", undefined, 400);

const parts = (j) => ({
  "3 suggestions": j.suggestions?.length === 3, "each has a reason": j.suggestions?.every((s) => s.ref && s.label && s.reason && Array.isArray(s.stock) && Array.isArray(s.evidence)),
  "stock not confirmed": j.stockConfirmed === false, "accuracy with baseline": j.accuracy?.top3 > j.accuracy?.baseline,
});
await test("parts: Paris", "/api/parts/predict", { visitId: "PLAN-2026-0037" }, 200, (j) => ({ ...parts(j), "Paris accuracy": j.accuracy?.n === 1592 }));
await test("parts: Lyon", "/api/parts/predict", { visitId: "PLAN-2026-0180", symptom: "le lave-vaisselle ne vidange plus" }, 200, (j) => ({ ...parts(j), "Lyon accuracy": j.accuracy?.n === 297 }));
await test("parts: no symptom", "/api/parts/predict", { visitId: "PLAN-2026-0180" }, 422);
await test("parts: unknown words", "/api/parts/predict", { visitId: "PLAN-2026-0180", symptom: "zzzz qqqq" }, 422);
await test("parts: unknown ID", "/api/parts/predict", { visitId: "NOPE" }, 404);
await test("parts: broken JSON", "/api/parts/predict", "{bad", 400);

await test("lundi", "/api/lundi", undefined, 200, (j) => {
  const want = { "REC-visites-a-verifier": 49, "REC-pieces-en-stock": 16, "REC-factures-a-faire": 38, "REC-relances": 763, "REC-points-ouverts": 63 };
  for (const r of j.recommendations ?? []) if (want[r.id] !== r.count) { warned++; console.log(`note ${r.id}: ${r.count}, was ${want[r.id]} on a fresh database (normal once visits change status)`); }
  return {
    "3 to 5 actions": j.recommendations?.length >= 3 && j.recommendations.length <= 5,
    "each has evidence, caution and status": j.recommendations?.every((r) => r.title && r.action && r.caution && r.evidence.length && r.evidence.every((e) => e.sourceIds.length) && ["pending", "approved", "rejected"].includes(r.status)),
    "invoice amount is about 8,116": Math.abs((j.recommendations?.find((r) => r.id === "REC-factures-a-faire")?.amount.value ?? 0) - 8115.93) < 0.01,
    pendingDocuments: typeof j.pendingDocuments?.count === "number",
  };
});
console.log(failed ? `\n${failed} test(s) failed` : `\nAll tests passed against ${base}${warned ? `, ${warned} note(s)` : ""}`);
process.exit(failed ? 1 : 0);
