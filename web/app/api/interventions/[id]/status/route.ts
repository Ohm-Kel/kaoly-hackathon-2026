import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { getVisit, setStatus } from "@/lib/db/visits";
const Body = z.object({ status: z.enum(["scheduled", "needs_review", "ready", "in_progress", "awaiting_part", "awaiting_report", "report_submitted", "completed", "cancelled"]) });
export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await ctx.params;
  if (!(await getVisit(id))) return fail("Intervention introuvable", 404);
  const { status } = Body.parse(await req.json());
  await setStatus(id, status);
  return Response.json({ id, status });
});
