import assert from "node:assert/strict";
import test from "node:test";
import { getInterventions } from "@/lib/intelligence/interventions";
import { POST } from "./route";

const request = (visitId: string) => POST(new Request("https://test.invalid/api/brief", {
  method: "POST", body: JSON.stringify({ visitId }),
}));

test("briefs use genuine scheduled visits in both branches", async () => {
  const visits = await getInterventions();
  for (const branch of ["Paris", "Lyon"]) {
    const visit = visits.find(v => v.branch === branch && v.equipment && v.problem && v.preflight.parts.length)!;
    const response = await request(visit.id);
    assert.equal(response.status, 200);
    const { brief } = await response.json();
    assert.ok(brief.includes(visit.equipment!.id));
    assert.ok(brief.includes(visit.problem));
    assert.ok(brief.includes(visit.preflight.parts[0].ref));
    assert.match(brief, /à vérifier/);
  }
  assert.equal((await request("inconnu")).status, 404);
  assert.equal((await request("")).status, 400);
});

test("missing symptoms stay distinct from historical observations in both branches", async () => {
  const cases = new Set<string>();
  for (const visit of await getInterventions()) {
    if (visit.problem !== null) continue;
    cases.add(visit.branch + "/" + visit.type);
    const response = await request(visit.id);
    assert.equal(response.status, 200);
    const { brief } = await response.json();
    const reason = visit.type === "depannage" ? "Dépannage — Symptôme non renseigné" : "Entretien";
    assert.ok(brief.split("\n").includes(reason), visit.id);
    assert.doesNotMatch(brief, /\b(null|undefined)\b/);
  }
  assert.deepEqual(cases, new Set(["Paris/depannage", "Paris/preventive", "Lyon/depannage", "Lyon/preventive"]));
});

test("Lyon return visit separates the reported symptom, history and suggested part", async () => {
  const response = await request("PLAN-2026-0055");
  assert.equal(response.status, 200);
  const { brief } = await response.json();
  assert.match(brief, /Retour — la CF neg ne démarre plus/);
  assert.match(brief, /Note du 24\/11\/2026/);
  assert.match(brief, /disponibilité à vérifier.*REGUL-POL-100/);
});
