/** Starts a real call to the demonstration phone. This site is public: outside the event a short code is asked; always one call at a time, and a limit per hour. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { list } from "@/lib/db/store";
import { getVisit } from "@/lib/db/visits";
import { codeMatches, dial, origin, phoneConfig, phoneOpen, putCall } from "@/lib/phone";
import { guardVisit } from "@/lib/session";
import type { PhoneCall } from "@/lib/types";
export const dynamic = "force-dynamic";
const Body = z.object({ visitId: z.string().max(40), code: z.string().max(40).default("") });
const MINUTE = 60_000;

export const GET = () => handle(async () => Response.json({ available: phoneConfig() !== null, open: phoneOpen() }));
export const POST = (req: Request) => handle(async () => {
  const config = phoneConfig();
  if (!config) return fail("Le téléphone n'est pas configuré", 503);
  const { visitId, code } = Body.parse(await req.json());
  if (!phoneOpen() && !codeMatches(code, config.code)) return fail("Code incorrect", 403);
  const visit = await getVisit(visitId);
  if (!visit) return fail("Intervention introuvable", 404);
  guardVisit(req, visit);
  if (["completed", "cancelled"].includes(visit.status)) return fail("Cette visite n'attend plus de compte rendu", 409);
  const calls = (await list("follow_ups")).filter((c): c is PhoneCall => "kind" in c && c.kind === "call");
  const age = (c: PhoneCall) => Date.now() - Date.parse(c.startedAt);
  if (calls.some((c) => (c.state === "calling" && age(c) < MINUTE) || (c.state === "talking" && age(c) < 7 * MINUTE))) return fail("Un appel est déjà en cours", 409);
  if (calls.filter((c) => c.state !== "failed" && age(c) < 60 * MINUTE).length >= 15) return fail("Trop d'appels cette heure-ci. Utilise l'appel à l'écran", 429);

  const call: PhoneCall = { id: `CALL-${crypto.randomUUID()}`, visitId, kind: "call", startedAt: new Date().toISOString(), state: "calling", messages: [], turns: 0, silences: 0 };
  await putCall(call);
  const problem = await dial(call, origin(req)).catch(() => "L'opérateur ne répond pas");
  if (problem) { await putCall({ ...call, state: "failed" }); return fail(problem, 502); }
  return Response.json({ call }, { status: 201 });
});
