import { fail, handle } from "@/lib/api";
import { getCall } from "@/lib/phone";
export const dynamic = "force-dynamic";
export const GET = (_: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const call = await getCall((await ctx.params).id);
  return call ? Response.json({ call }) : fail("Appel introuvable", 404);
});
