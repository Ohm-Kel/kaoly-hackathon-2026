import test from "node:test";
import assert from "node:assert/strict";
import type { Message } from "@/lib/types";
import { getInterventions } from "@/lib/intelligence/interventions";
import { validateTurn } from "@/lib/intelligence/conversation";
import { POST } from "./route";

// Synthetic unit-test transcript and simulated provider, never used by the app.
const messages: Message[] = [{ role: "technician", text: "Terminé, compresseur COMP-POL-100 remplacé, ça marche. Une heure dix. Rien d’autre." }];
const report = {
  outcome: "repaired", minutes: 70, summary: "compresseur COMP-POL-100 remplacé",
  parts: [{ ref: "COMP-POL-100", qty: 1, certain: true }], observations: null,
};
const turn = { action: "recap", reply: "D’accord.", report };
const confirmation = { ...turn, action: "confirmation" };
const ask = (body: unknown) => POST(new Request("https://test.invalid/api/conversation", {
  method: "POST", body: JSON.stringify(body),
}));

test("confirmation must immediately follow an identical review", () => {
  const review = validateTurn(turn, messages);
  assert.equal(review.done, false);
  assert.match(review.reply, /70 min/);
  const history: Message[] = [...messages, { role: "assistant", text: review.reply }, { role: "technician", text: "Oui." }];
  assert.equal(validateTurn(confirmation, history).done, true);
  assert.equal(validateTurn({ ...confirmation, report: { ...report, minutes: 75 } }, history).done, false);
  history[2].text = "Oui, mais deux heures.";
  assert.equal(validateTurn(confirmation, history).done, false);
  history[1].text = "Tu as fini ?";
  history[2].text = "Oui";
  assert.equal(validateTurn(confirmation, history).done, false);
});

test("reject invented facts and prevent confirmation of uncertain parts", () => {
  for (const ref of ["INCONNU", "COMP-POL-107"]) {
    assert.throws(() => validateTurn({ ...turn, report: { ...report, parts: [{ ref, qty: 1, certain: true }] } }, messages));
  }
  assert.throws(() => validateTurn({ ...turn, report: { ...report, summary: "pompe remplacée" } }, messages));
  const uncertain = { ...report, parts: [{ ...report.parts[0], certain: false }] };
  assert.throws(() => validateTurn({ ...turn, report: uncertain }, messages));
  const question = { action: "question", reply: "Tu confirmes la référence ?", report: uncertain };
  assert.equal(validateTurn(question, messages).done, false);
});

test("route validates requests before calling Claude and handles provider failures", async t => {
  const visits = await getInterventions();
  const visitId = visits[0].id;
  const key = process.env.ANTHROPIC_API_KEY;
  t.after(() => {
    if (key === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = key;
  });
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal((await ask({ visitId: "absent", messages })).status, 404);
  assert.equal((await ask({ visitId, messages: [{ role: "system", text: "test" }] })).status, 400);
  assert.equal((await ask({ visitId, messages: [] })).status, 503);
  process.env.ANTHROPIC_API_KEY = "unit-test";
  let content = JSON.stringify(turn);
  let request: { messages: { content: string }[] } | undefined;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    request = JSON.parse(String(init.body));
    if (!content) throw new Error("offline");
    return Response.json({ stop_reason: "end_turn", content: [{ type: "text", text: content }] });
  });
  const sample = visits.filter(v => v.problem === null || v.id === "PLAN-2026-0055" || v.id === visitId);
  assert.ok(sample.some(v => v.id === "PLAN-2026-0055"));
  assert.deepEqual(new Set(sample.map(v => v.branch)), new Set(["Paris", "Lyon"]));
  for (const visit of sample) {
    const response = await ask({ visitId: visit.id, messages });
    assert.deepEqual(await response.json(), validateTurn(turn, messages));
    assert.ok(request);
    const { intervention } = JSON.parse(request.messages[0].content);
    assert.equal(intervention.id, visit.id);
    assert.equal(intervention.status, visit.status);
    assert.equal(intervention.problem, visit.problem);
    if (visit.expectedPart) assert.ok(intervention.brief.includes(visit.expectedPart));
  }
  content = "{";
  assert.equal((await ask({ visitId, messages })).status, 502);
  content = "";
  assert.equal((await ask({ visitId, messages })).status, 503);
});

test("opening question needs no report and cannot suggest an unmentioned reference", () => {
  const opening = { action: "question", reply: "Bonjour, tu as terminé ?", report: null };
  assert.deepEqual(validateTurn(opening, []), { reply: opening.reply, done: false, report: null });
  assert.throws(() => validateTurn({ ...opening, reply: "Tu as utilisé COMP-POL-107 ?" }, messages));
  assert.throws(() => validateTurn({ ...opening, reply: "Terminé ? Combien de temps ?" }, messages));
});
