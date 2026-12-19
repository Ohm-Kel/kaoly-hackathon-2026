import { fail, handle } from "@/lib/api";
import { getIntervention } from "@/lib/intelligence/interventions";
export const dynamic = "force-dynamic";
export const GET = (_: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const packet = await getIntervention((await params).id);
  return packet ? Response.json(packet) : fail("Intervention introuvable", 404);
});
