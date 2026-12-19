import { handle } from "@/lib/api";
import { revokeKey } from "@/lib/connect";
export const DELETE = (_: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => { await revokeKey((await ctx.params).id); return Response.json({ ok: true }); });
