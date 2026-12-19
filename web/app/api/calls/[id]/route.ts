import { fail, handle } from "@/lib/api";
import { getCall } from "@/lib/phone";
export const dynamic = "force-dynamic";
export const GET = (_: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const call = await getCall((await ctx.params).id);
  if (!call) return fail("Appel introuvable", 404);
  const { ready: _ready, ...shown } = call; // holds an address with the operator's key
  return Response.json({ call: shown });
});
