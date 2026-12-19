import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { put } from "@/lib/db/store";
import { getLundi } from "@/lib/intelligence/lundi";
const Body = z.object({ decision: z.enum(["approved", "rejected"]) });
export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await ctx.params;
  const { decision } = Body.parse(await req.json());
  if (!(await getLundi()).recommendations.some((r) => r.id === id)) return fail("Décision introuvable", 404);
  await put("approvals", { id: crypto.randomUUID(), targetId: id, target: "recommendation", decision, role: "ceo", note: null, createdAt: new Date().toISOString() });
  return Response.json({ id, status: decision });
});
