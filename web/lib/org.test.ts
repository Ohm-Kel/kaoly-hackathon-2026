import assert from "node:assert/strict";
import { test } from "node:test";
import { ClientsBody, sortClients } from "./clients";
import { lateCustomers } from "./intelligence/lundi";
import { alreadyDone, priceJob, waitingIn } from "./org";
import { lateLetters } from "./relances";
import { mayOpen } from "./roles";
import { clientToken, codeOpens, deviceCookie, knowsBrevane, readClientToken, readReportToken, reportToken, seal, sessionOf, technicianCode } from "./session";
import type { Job, JobReport, JobRow } from "./types";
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
test("a company is reminded: the office after a day, the direction after two, and of late reports", () => {
  const now = Date.parse("2026-12-19T08:00:00Z"), row = (hours: number, status = "pending") => ({ ref: String(hours), date: "2026-12-10", report: { createdAt: new Date(now - hours * 3.6e6).toISOString() }, docs: [{ key: "facture", status, totalHT: 1, lines: [], checks: [] }] }) as unknown as JobRow;
  const w = waitingIn([row(2), row(30), row(50), row(60, "approved"), { ref: "L", date: "2026-12-18", report: null, docs: [] } as unknown as JobRow, { ref: "T", date: "2026-12-19", report: null, docs: [] } as unknown as JobRow], now, true);
  assert.equal(w.bureau.length, 2); assert.equal(w.direction.length, 1); assert.deepEqual(w.late.map((j) => j.ref), ["L"]);
});
test("a late-payment letter adds up and never mixes customers", () => {
  const all = lateLetters(); assert.equal(all.length, 20);
  for (const [i, c] of lateCustomers.entries()) { assert.equal(Math.round(c.lines.reduce((s, l) => s + l[2], 0) * 100), Math.round(c.totalTTC * 100)); assert.equal(c.lines.length, c.count); assert.equal(all[i].firm, all[i].days >= 30); assert.ok(all[i].days > 0); for (const [id] of c.lines) assert.ok(all[i].body.join().includes(id)); }
});
test("Brévane's posts only open on a device that gave the password, and a new password signs it out", () => {
  const ask = (...c: string[]) => new Request("http://x", { headers: { cookie: c.map((x) => x.split(";")[0]).join("; ") } }), device = deviceCookie(), post = `pp-session=${seal({ role: "bureau" })}`;
  assert.ok(knowsBrevane(ask(device))); assert.equal(sessionOf(ask(post, device))?.role, "bureau"); assert.equal(sessionOf(ask(post)), null);
  assert.equal(sessionOf(ask(`pp-session=${seal({ role: "entreprise", company: "ORG-a" })}`))?.company, "ORG-a");
  for (const bad of ["pp-brevane=", "pp-brevane=9999999999999.x", device.replace(/=(\d)/, "=9$1"), deviceCookie(true)]) assert.equal(knowsBrevane(ask(bad)), false);
  process.env.BREVANE_PASSWORD = "autre"; assert.equal(knowsBrevane(ask(device)), false); delete process.env.BREVANE_PASSWORD;
});
test("a technician's code: five digits, any in the demonstration, only their own when strict", () => {
  const own = technicianCode("E101"); assert.match(own, /^\d{5}$/); assert.equal(technicianCode("E101"), own); assert.notEqual(technicianCode("E102"), own);
  assert.ok(codeOpens("E101", "00000")); for (const bad of ["", "1234", "123456", "abcde"]) assert.equal(codeOpens("E101", bad), false);
  process.env.TECHNICIAN_CODES = "strict"; assert.ok(codeOpens("E101", own)); assert.equal(codeOpens("E102", own), false); delete process.env.TECHNICIAN_CODES;
});
