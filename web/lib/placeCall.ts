import { fail } from "./api";
import { list } from "./db/store";
import { dial, putCall } from "./phone";
import type { PhoneCall } from "./types";
const MINUTE = 60_000;
/** One call at a time and fifteen an hour, for Brévane and for every company together: there is one demonstration phone. */
export async function placeCall(visitId: string, base: string): Promise<Response> {
  const calls = (await list("follow_ups")).filter((c): c is PhoneCall => "kind" in c && c.kind === "call");
  const age = (c: PhoneCall) => Date.now() - Date.parse(c.startedAt);
  if (calls.some((c) => (c.state === "calling" && age(c) < MINUTE) || (c.state === "talking" && age(c) < 7 * MINUTE))) return fail("Un appel est déjà en cours", 409);
  if (calls.filter((c) => c.state !== "failed" && age(c) < 60 * MINUTE).length >= 15) return fail("Trop d'appels cette heure-ci. Utilise l'appel à l'écran", 429);

  const call: PhoneCall = { id: `CALL-${crypto.randomUUID()}`, visitId, kind: "call", startedAt: new Date().toISOString(), state: "calling", messages: [], turns: 0, silences: 0 };
  await putCall(call);
  const problem = await dial(call, base).catch(() => "L'opérateur ne répond pas");
  if (problem) { await putCall({ ...call, state: "failed" }); return fail(problem, 502); }
  return Response.json({ call }, { status: 201 });
}
