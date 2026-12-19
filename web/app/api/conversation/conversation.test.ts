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
const turn = { mentions: [{ message: 0, ref: "COMP-POL-100" }], action: "recap", reply: "D’accord.", report };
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
  assert.equal(validateTurn({ ...turn, report: uncertain }, messages).done, false);
  const question = { ...turn, action: "question", reply: "Tu confirmes la référence ?", report: uncertain };
  assert.equal(validateTurn(question, messages).done, false);
});

test("route validates requests before calling OpenAI and handles provider failures", async t => {
  const visits = await getInterventions();
  const visitId = visits[0].id;
  const key = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  t.after(() => {
    if (model === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = model;
    if (key === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = key;
  });
  delete process.env.OPENAI_API_KEY;
  assert.equal((await ask({ visitId: "absent", messages })).status, 404);
  assert.equal((await ask({ visitId, messages: [{ role: "system", text: "test" }] })).status, 400);
  const opening = await ask({ visitId, messages: [] }); // the first line never needs the model
  assert.equal(opening.status, 200);
  assert.equal((await opening.json()).done, false);
  assert.equal((await ask({ visitId, messages })).status, 503);
  process.env.OPENAI_API_KEY = "unit-test";
  let content = JSON.stringify(turn);
  process.env.OPENAI_MODEL = "test-model";
  let request: { input: string } | undefined;
  let status = "completed";
  let type = "output_text";
  let http = 200;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    assert.equal(init.method, "POST");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer unit-test");
    const payload = JSON.parse(String(init.body));
    assert.equal(payload.model, "test-model");
    assert.equal(payload.store, false);
    assert.equal(payload.text.format.type, "json_schema");
    assert.equal(payload.text.format.strict, true);
    assert.equal(payload.text.format.schema.additionalProperties, false);
    assert.ok(payload.text.format.schema.required.includes("mentions"));
    assert.ok(!String(init.body).includes("unit-test"));
    request = payload;
    if (!content) throw new Error("offline");
    if (http !== 200) return Response.json({ error: "unit-test" }, { status: http });
    return Response.json({ status, output: [
      { type: "reasoning" },
      { type: "message", role: "assistant", status, content: [{ type, text: content }] },
    ] });
  });
  const sample = visits.filter(v => v.problem === null || v.id === "PLAN-2026-0055" || v.id === visitId);
  assert.ok(sample.some(v => v.id === "PLAN-2026-0055"));
  assert.deepEqual(new Set(sample.map(v => v.branch)), new Set(["Paris", "Lyon"]));
  for (const visit of sample) {
    const response = await ask({ visitId: visit.id, messages });
    assert.deepEqual(await response.json(), validateTurn(turn, messages));
    assert.ok(request);
    const { intervention } = JSON.parse(request.input);
    assert.equal(intervention.id, visit.id);
    assert.equal(intervention.status, visit.status);
    assert.equal(intervention.problem, visit.problem);
    if (visit.expectedPart) assert.ok(intervention.brief.includes(visit.expectedPart));
  }
  status = "incomplete";
  assert.equal((await ask({ visitId, messages })).status, 502);
  status = "completed";
  type = "refusal";
  assert.equal((await ask({ visitId, messages })).status, 502);
  type = "output_text";
  http = 429;
  const limited = await ask({ visitId, messages });
  assert.equal(limited.status, 503);
  assert.doesNotMatch(await limited.text(), /unit-test/);
  http = 504;
  assert.equal((await ask({ visitId, messages })).status, 504);
  http = 200;
  content = "{";
  assert.equal((await ask({ visitId, messages })).status, 502);
  content = "";
  assert.equal((await ask({ visitId, messages })).status, 503);
});

test("opening question needs no report and cannot suggest an unmentioned reference", () => {
  const opening = { mentions: [], action: "question", reply: "Bonjour, tu as terminé ?", report: null };
  assert.deepEqual(validateTurn(opening, []), { reply: opening.reply, done: false, report: null });
  assert.throws(() => validateTurn({ ...opening, reply: "Tu as utilisé COMP-POL-107 ?" }, messages));
  const plain: Message[] = [{ role: "technician", text: "Le client était absent, je suis reparti" }];
  assert.equal(validateTurn({ ...opening, reply: "Terminé ? Combien de temps ?" }, plain).reply, "Terminé ?");
  // Seen with the real model: a false mention, an empty recap text and an added full stop.
  const absent = { action: "recap", reply: "", mentions: [{ message: 0, ref: null }],
    report: { outcome: "client_absent", minutes: null, parts: [], observations: null, summary: plain[0].text + "." } };
  const review = validateTurn(absent, plain);
  assert.match(review.reply, /Client absent/);
  assert.equal(review.report?.summary, plain[0].text);
});

test("unidentified replacement survives clarification, recap and explicit confirmation", () => {
  const statement = "J’ai remplacé le ventilateur. Ça marche.";
  const history: Message[] = [{ role: "technician", text: statement }];
  const extracted = { ...turn, mentions: [], report: { ...report, summary: "Ça marche.", parts: [] } };
  const question = validateTurn(extracted, history);
  assert.equal(question.done, false);
  assert.match(question.reply, /référence exacte.*\?/);
  assert.ok(question.report?.summary?.includes(statement));
  history.push({ role: "assistant", text: question.reply }, { role: "technician", text: "Je ne l’ai pas." });
  const review = validateTurn(extracted, history);
  assert.match(review.reply, /Référence incertaine/);
  history.push({ role: "assistant", text: review.reply }, { role: "technician", text: "Oui." });
  const final = validateTurn({ ...extracted, action: "confirmation" }, history);
  assert.equal(final.done, true);
  assert.deepEqual(final.report?.parts, []);
  assert.ok(final.report?.summary?.includes(statement));
});

test("a later exact catalogue reference can resolve a speech recognition error", () => {
  const history: Message[] = [{ role: "technician", text: "Compresseur changé, com pol cent. Ça marche." }];
  const extracted = { ...turn, mentions: [{ message: 0, ref: null }], report: { ...report, summary: "Compresseur changé", parts: [] } };
  const question = validateTurn(extracted, history);
  assert.match(question.reply, /référence exacte/);
  history.push({ role: "assistant", text: question.reply }, { role: "technician", text: "Un COMP-POL-100." });
  const review = validateTurn({ ...turn, report: { ...report, summary: "Compresseur changé" } }, history);
  assert.deepEqual(review.report?.parts, report.parts);
  assert.doesNotMatch(review.reply, /incertaine/);
  assert.equal(review.done, false);
});

test("one priced part cannot hide a second unmatched part", () => {
  const other = "Joint neuf posé, code JOINT-XYZ-999.";
  const history: Message[] = [...messages, { role: "technician", text: other }];
  const result = validateTurn({
    ...turn, mentions: [...turn.mentions, { message: 1, ref: null }],
    report: { ...report, parts: [...report.parts, { ref: "JOINT-XYZ-999", qty: 1, certain: false }] },
  }, history);
  assert.equal(result.done, false);
  assert.deepEqual(result.report?.parts, report.parts);
  assert.ok(result.report?.summary?.includes(other));
  assert.ok(result.report?.summary?.includes(report.summary));
});

test("the clarification preserves a free-form mention even if extraction later drops it", () => {
  const statement = "Ventilo neuf en place.";
  const history: Message[] = [{ role: "technician", text: statement }];
  const first = validateTurn({
    action: "question", reply: "Combien de temps ?", report: null, mentions: [{ message: 0, ref: null }],
  }, history);
  assert.match(first.reply, /référence exacte/);
  history.push({ role: "assistant", text: first.reply }, { role: "technician", text: "Je ne sais pas. Ça marche." });
  const review = validateTurn({ ...turn, mentions: [], report: { ...report, summary: "Ça marche.", parts: [] } }, history);
  assert.ok(review.report?.summary?.includes(statement));
  assert.match(review.reply, /Référence incertaine/);
});

test("an exact reference answering the question settles one part, never two", () => {
  const talk = (statement: string): Message[] => {
    const start: Message[] = [{ role: "technician", text: statement }];
    const asked = validateTurn({ action: "question", reply: "Autre chose ?", report: null, mentions: [{ message: 0, ref: null }] }, start);
    return [...start, { role: "assistant", text: asked.reply }, { role: "technician", text: "La pièce posée est VEVAP-GLA-100, une seule" }];
  };
  const extracted = (summary: string) => ({ action: "recap", reply: "", mentions: [{ message: 0, ref: null }],
    report: { outcome: "repaired", minutes: 70, observations: null, summary, parts: [{ ref: "VEVAP-GLA-100", qty: 1, certain: true }] } });
  const one = "C'est réparé, j'ai changé le ventilateur, une heure dix";
  const two = "C'est réparé, j'ai changé le ventilateur et la pompe, une heure dix";
  assert.equal(validateTurn(extracted(one), talk(one)).report?.summary, one);
  assert.match(validateTurn(extracted(two), talk(two)).report?.summary ?? "", /^Référence incertaine/);
});
