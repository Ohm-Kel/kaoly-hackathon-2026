import assert from "node:assert/strict";
import { expectedEnd } from "./durations";
import test from "node:test";
import { toCsv } from "./accounting";
import { pdf } from "./pdf";
import visits from "@/data/visits.json";
import { checkVisit } from "./connect";
import { buildDrafts } from "./pricing/drafts";
import { mayOpen } from "./roles";
import { clientToken, readClientToken, seal, unseal } from "./session";
import { dueReminders, DEFAULTS, plusMinutes } from "./rules";
import type { Draft, Report, Visit } from "./types";
import { isoDate, parse } from "./ui/csv";

test("a session cannot be forged or altered", () => {
  const good = seal({ role: "technicien", technicianId: "E101" });
  assert.equal(unseal(good)?.technicianId, "E101");
  const other = Buffer.from(JSON.stringify({ role: "direction", until: Date.now() + 1e6 })).toString("base64url");
  for (const bad of [undefined, "", "a.b", `${other}.${good.split(".")[1]}`, `${good}x`]) assert.equal(unseal(bad), null);
});
test("each person only reaches their own screens", () => {
  assert.ok(mayOpen("technicien", "/technicien") && !mayOpen("technicien", "/lundi") && !mayOpen("technicien", "/api/documents") && !mayOpen("technicien", "/api/lundi"));
  assert.ok(!mayOpen("bureau", "/lundi") && mayOpen("bureau", "/api/documents/FAC-1/approve") && !mayOpen("regulation", "/bureau"));
  assert.ok(!mayOpen("bureau", "/bureaux"));
});
test("the API check agrees with the planning check on return visits", () => {
  const returns = (visits as unknown as (Visit & { preflight: { necessity: { status: string } } })[]).filter((v) => v.type === "revisite");
  const differ = returns.filter((v) => checkVisit({ client: v.customer.id, part: v.expectedPart, date: v.date }).needed !== v.preflight.necessity.status);
  console.log(`returns ${returns.length}, different answers: ${differ.map((v) => v.id).join(" ") || "none"}`);
  assert.ok(differ.length <= returns.length * 0.05);
  assert.equal(checkVisit({ client: "constructor" }).needed, "unknown");
  assert.equal(checkVisit({ client: "CLI-10644", part: "PAS-UNE-PIECE" }).needed, "unknown");
});
test("a replacement quote is priced from past quotes and stays to be approved", () => {
  const v = (visits as unknown as Visit[]).find((x) => x.equipment?.type === "Armoire réfrigérée")!;
  const report = { id: "r", visitId: v.id, outcome: "replace", minutes: 45, parts: [], observations: null, summary: null, source: "form", transcript: [], createdAt: "" } as Report;
  const quote = buildDrafts(v, report).find((d) => d.kind === "quote")!;
  assert.deepEqual([quote.totalHT, quote.level, quote.status], [7040.05, "orange", "pending"]);
  const unknown = buildDrafts({ ...v, equipment: null }, report).find((d) => d.kind === "quote")!;
  assert.deepEqual([unknown.totalHT, unknown.level], [null, "red"]);
});
test("files from Paris and Lyon are both read", () => {
  assert.deepEqual(parse('a,b\r\n"x, ""y""",2\n'), [["a", "b"], ['x, "y"', "2"], []]);
  assert.deepEqual(parse("Code;Pièce\n411;P")[1], ["411", "P"]);
  assert.deepEqual(["01/12/2026", "1/12/26", "2026-12-01", "31/02/2026", "demain"].map(isoDate), ["2026-12-01", "2026-12-01", "2026-12-01", null, null]);
});
test("reminders go to the office first, then to the president, until someone decides", () => {
  const now = Date.parse("2026-12-19T08:00:00Z"), doc = (hours: number, more: Partial<Draft> = {}) => ({ draft: { id: String(hours), status: "pending", checks: [], createdAt: new Date(now - hours * 3.6e6).toISOString(), ...more } as unknown as Draft });
  const sign = { checks: [{ level: "orange" as const, text: "À signer par la présidente : 24 000 € HT" }] };
  const docs = [doc(2), doc(25), doc(50), doc(60, { status: "approved" }), doc(26, sign), doc(3, sign)], ids = (d: typeof docs) => d.map((x) => x.draft.id).join();
  const due = dueReminders(docs, DEFAULTS, now);
  assert.equal(ids(due.bureau), "25,50"); assert.equal(ids(due.direction), "50,26");
  const asked = dueReminders(docs, DEFAULTS, now, false);
  assert.equal(ids(asked.bureau), "2,25,50"); assert.equal(ids(asked.direction), "50,26,3");
});
test("a customer link opens one document only, and is not a session", () => {
  const t = clientToken("DEV-1");
  assert.equal(readClientToken(t), "DEV-1");
  assert.equal(readClientToken(`${Buffer.from("DEV-2").toString("base64url")}.${t.split(".")[1]}`), null);
  assert.equal(unseal(t), null);
  assert.equal(plusMinutes("2026-12-01T15:45", 30), "2026-12-01T16:15"); assert.equal(plusMinutes("2026-12-01T23:50", 30), "2026-12-01T23:59");
});
test("the AI calls after the usual time from the arrival, otherwise at the end of the slot", () => {
  const v = { branch: "Lyon", type: "depannage", date: "2026-12-01", slot: "13:30-15:30" } as const;
  assert.equal(expectedEnd(v), "2026-12-01T15:30"); assert.equal(expectedEnd(v, "2026-12-01T13:40"), "2026-12-01T15:25");
  assert.equal(expectedEnd({ ...v, type: "installation" }, "2026-12-01T13:40"), "2026-12-01T23:59");
});
test("the accounting file opens in Excel and never runs a customer's name", () => {
  const base = { id: "D1", kind: "invoice" as const, visitId: "V1", lines: [{ label: "Déplacement" }, { label: "Main-d'œuvre" }], decidedAt: "2026-12-01T23:30:00Z" };
  const file = toCsv([{ ...base, client: { id: "C1", name: '=HYPERLINK("x");\nfin' }, totalHT: 1140.5 }, { ...base, client: null, totalHT: null }]);
  const rows = parse(file.slice(1)).filter((r) => r.length);
  assert.ok(file.startsWith("\uFEFF") && rows.length === 3 && rows.every((r) => r.length === 9));
  assert.deepEqual(rows[1], ["D1", "Facture", "02/12/2026", "C1", `'=HYPERLINK("x"); fin`, "V1", "Déplacement, Main-d'œuvre", "1140,50", ""]);
  assert.equal(rows[2][7], "");
});
test("the file joined to the office email is a sound PDF, even with a very long conversation", () => {
  const file = pdf(Array.from({ length: 200 }, (_, i) => ({ text: `Ligne ${i} (œuvre) \\ 12,50 € ${"mot ".repeat(40)}`, right: "12,50 €" }))).toString("latin1");
  assert.ok(file.startsWith("%PDF-") && (file.match(/\/Type \/Page /g) ?? []).length > 5);
  const table = Number(file.match(/startxref\n(\d+)/)![1]);
  assert.equal(file.slice(table, table + 4), "xref");
  [...file.slice(table).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(file.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
});
