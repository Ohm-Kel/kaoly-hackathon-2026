/** Who could take this visit, and giving it to them. Only the dispatcher and the CEO reach this address. */
import { z } from "zod";
import { handle } from "@/lib/api";
import { assign, candidates } from "@/lib/db/assign";
import { put } from "@/lib/db/store";
import { sessionOf } from "@/lib/session";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export const GET = (_: Request, ctx: Ctx) => handle(async () => Response.json({ technicians: await candidates((await ctx.params).id) }));
export const POST = (req: Request, ctx: Ctx) => handle(async () => {
  const { id } = await ctx.params, visit = await assign(id, z.object({ technicianId: z.string().max(20) }).parse(await req.json()).technicianId);
  await put("approvals", { id: crypto.randomUUID(), targetId: id, target: "recommendation", decision: "approved", role: sessionOf(req)?.role === "direction" ? "ceo" : "dispatcher", note: `confiée à ${visit.technician.name}`, createdAt: new Date().toISOString() });
  return Response.json({ id, technician: visit.technician });
});
