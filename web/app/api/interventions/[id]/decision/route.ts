/** The dispatcher's decision on a planned visit. The preflight only suggests; this is where a person decides. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { put } from "@/lib/db/store";
import { getVisit, plannedStatus, setStatus } from "@/lib/db/visits";
import type { VisitStatus } from "@/lib/types";
const Body = z.object({ decision: z.enum(["go", "call", "cancel", "reopen"]) });
const OPEN: VisitStatus[] = ["scheduled", "needs_review", "ready", "awaiting_part", "cancelled"];
export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await ctx.params;
  const { decision } = Body.parse(await req.json());
  const visit = await getVisit(id);
  if (!visit) return fail("Intervention introuvable", 404);
  if (!OPEN.includes(visit.status)) return fail("Le travail a déjà commencé : la régulation ne peut plus changer cette visite", 409);
  const status = decision === "go" ? "ready" : decision === "call" ? "needs_review" : decision === "cancel" ? "cancelled" : plannedStatus(id)!;
  await setStatus(id, status);
  await put("approvals", {
    id: crypto.randomUUID(), targetId: id, target: "recommendation", decision: decision === "cancel" ? "rejected" : "approved",
    role: "dispatcher", note: decision, createdAt: new Date().toISOString(),
  });
  return Response.json({ id, status });
});
