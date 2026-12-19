import { fail, handle } from "@/lib/api";
import { requireKey } from "@/lib/connect";
import { getIntervention } from "@/lib/intelligence/interventions";
export const dynamic = "force-dynamic";
export const GET = (req: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  await requireKey(req);
  const visit = await getIntervention((await ctx.params).id);
  return visit ? Response.json({ visit }) : fail("Intervention introuvable", 404);
});
