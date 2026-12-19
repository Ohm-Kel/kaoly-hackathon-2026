import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { put, replaceDraft } from "@/lib/db/store";
import { forgottenInvoices, getLundi } from "@/lib/intelligence/lundi";
const Body = z.object({ decision: z.enum(["approved", "rejected"]) });
export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await ctx.params;
  const { decision } = Body.parse(await req.json());
  if (!(await getLundi()).recommendations.some((r) => r.id === id)) return fail("Décision introuvable", 404);
  // Deciding to invoice the forgotten repairs prepares the drafts. Existing ones are never overwritten.
  const prepared = id === "REC-factures-a-faire" && decision === "approved"
    ? (await Promise.all(forgottenInvoices(new Date().toISOString()).map((d) => replaceDraft(null, d)))).filter(Boolean).length : 0;
  await put("approvals", { id: crypto.randomUUID(), targetId: id, target: "recommendation", decision, role: "ceo", note: null, createdAt: new Date().toISOString() });
  return Response.json({ id, status: decision, prepared });
});
