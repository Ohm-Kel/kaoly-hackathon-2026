/** Starts a real call to the demonstration phone. This site is public: outside the event a short code is asked; always one call at a time, and a limit per hour. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { getVisit } from "@/lib/db/visits";
import { codeMatches, origin, phoneConfig, phoneOpen } from "@/lib/phone";
import { placeCall } from "@/lib/placeCall";
import { guardVisit } from "@/lib/session";
export const dynamic = "force-dynamic";
const Body = z.object({ visitId: z.string().max(40), code: z.string().max(40).default("") });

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
  return placeCall(visitId, origin(req));
});
