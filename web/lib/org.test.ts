import assert from "node:assert/strict";
import { test } from "node:test";
import { ClientsBody, sortClients } from "./clients";
import { alreadyDone, priceJob } from "./org";
import { mayOpen } from "./roles";
import { clientToken, readClientToken, readReportToken, reportToken } from "./session";
import type { Job, JobReport } from "./types";
const report = (more: Partial<JobReport> = {}): JobReport => ({ outcome: "repaired", minutes: 70, items: [], unlisted: null, text: null, createdAt: "", ...more });
test("a company's invoice follows its own prices", () => {
  const c = { hour: 60, travel: 45, items: [{ ref: "VANNE", label: "Vanne", price: 19.9 }] };
  const [f] = priceJob(c, report({ items: [{ ref: "VANNE", qty: 2 }] }), "Chaudière");
  assert.equal(f.totalHT, 45 + 90 + 39.8);
  assert.equal(priceJob(c, report({ outcome: "client_absent", minutes: null }), "x")[0].totalHT, 45);
  assert.equal(priceJob(c, report({ outcome: "not_finished" }), "x").length, 0);
  const [inv, quote] = priceJob(c, report({ outcome: "replace", unlisted: "un joint" }), "Chaudière");
  assert.equal(inv.checks[0].level, "orange"); assert.equal(quote.totalHT, null);
});
test("the same work at the same customer is flagged for 60 days", () => {
  const job = (ref: string, date: string, more: Partial<Job> = {}) => ({ ref, clientRef: "C1", techRef: "T", date, slot: null, subject: "Réparer la chaudière", problem: null, createdAt: "", report: report(), docs: [], ...more }) as Job;
  const ask = { ref: "V9", clientRef: "C1", subject: "reparer la  CHAUDIERE", date: "2026-12-19" };
  assert.equal(alreadyDone([job("V1", "2026-12-01")], ask)?.ref, "V1");
  for (const other of [job("V1", "2026-09-01"), job("V1", "2026-12-01", { clientRef: "C2" }), job("V1", "2026-12-01", { report: null }), job("V9", "2026-12-01")]) assert.equal(alreadyDone([other], ask), null);
});
test("a known name is not created twice, a known code is updated", () => {
  const known = [{ ref: "C-1", name: "Boulangerie Martin" }], run = (body: unknown) => sortClients(ClientsBody.parse(body), known, (s) => s ?? "Siège", "C");
  assert.deepEqual(run({ name: "BOULANGERIE  martin" }).duplicates, [{ name: "BOULANGERIE  martin", existing: "C-1" }]);
  assert.equal(run({ name: "Boulangerie Martin", force: true }).created.length, 1);
  assert.deepEqual(run({ id: "C-1", name: "Martin et fils" }).updated, ["C-1"]);
  assert.equal(run({ clients: [{ name: "A" }, { name: "a" }] }).duplicates.length, 1);
  assert.throws(() => ClientsBody.parse({ id: "x/../y", name: "A" })); assert.throws(() => ClientsBody.parse({ name: "A", email: "nope" }));
});
test("a company reaches nothing of Brévane, and links do not swap roles", () => {
  for (const p of ["/lundi", "/api/documents", "/api/clients", "/api/connexions"]) assert.equal(mayOpen("entreprise", p), false);
  for (const r of ["direction", "bureau", "technicien", "regulation"] as const) assert.equal(mayOpen(r, "/api/espace"), false);
  assert.equal(readReportToken(reportToken("ORG-a/V/1")), "ORG-a/V/1"); assert.equal(readReportToken(clientToken("ORG-a/V/1")), null); assert.equal(readClientToken(reportToken("ORG-a/V/1")), null);
});
