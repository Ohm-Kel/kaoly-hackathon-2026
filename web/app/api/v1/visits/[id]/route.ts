import { fail, handle } from "@/lib/api";
import { requireKey } from "@/lib/connect";
import { companyVisits } from "@/lib/org";
import { getIntervention } from "@/lib/intelligence/interventions";
export const dynamic = "force-dynamic";
export const GET = (req: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const company = await requireKey(req);
  if (company) {
    const { id } = await ctx.params, found = (await companyVisits(company)).find((v) => v.id === id);
    return found ? Response.json(found) : fail("Visite introuvable", 404);
  }
  const visit = await getIntervention((await ctx.params).id);
  return visit ? Response.json({ visit }) : fail("Intervention introuvable", 404);
});
