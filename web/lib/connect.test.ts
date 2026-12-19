import assert from "node:assert/strict";
import test from "node:test";
import visits from "@/data/visits.json";
import { checkVisit } from "./connect";
import { buildDrafts } from "./pricing/drafts";
import { mayOpen } from "./roles";
import { seal, unseal } from "./session";
import type { Report, Visit } from "./types";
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
