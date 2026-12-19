import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { getIntervention, SNAPSHOT_DATE } from "@/lib/intelligence/interventions";
export const dynamic = "force-dynamic";

const Body = z.object({ visitId: z.string().max(40) });
async function preflight(visitId: string) {
  const visit = await getIntervention(visitId);
  if (!visit) return fail("Intervention introuvable", 404);
  return Response.json({ visitId, preflight: visit.preflight, stockDate: SNAPSHOT_DATE, stockConfirmed: false });
}
/** Is the visit still needed, is the part ready, what else is open? It flags; a person decides. */
export const GET = (req: Request) => handle(async () => preflight(Body.parse({ visitId: new URL(req.url).searchParams.get("visitId") ?? undefined }).visitId));
export const POST = (req: Request) => handle(async () => preflight(Body.parse(await req.json()).visitId));
