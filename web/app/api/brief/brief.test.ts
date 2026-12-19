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
