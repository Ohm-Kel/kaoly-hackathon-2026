import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { buildBrief } from "@/lib/intelligence/brief";
import { guardVisit } from "@/lib/session";
import { getIntervention } from "@/lib/intelligence/interventions";

const Body = z.strictObject({ visitId: z.string().trim().min(1).max(40) });

export const POST = (req: Request) => handle(async () => {
  const body = Body.safeParse(await req.json());
  if (!body.success) return fail("Identifiant d’intervention invalide.", 400);
  const visit = await getIntervention(body.data.visitId);
  if (!visit) return fail("Intervention introuvable.", 404);
  guardVisit(req, visit);
  return Response.json({ brief: buildBrief(visit) });
});
