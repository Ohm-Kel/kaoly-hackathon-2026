import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { createKey } from "@/lib/connect";
const Body = z.object({ name: z.string().trim().min(1).max(60) });
export const POST = (req: Request) => handle(async () => {
  const created = await createKey(Body.parse(await req.json()).name);
  return created ? Response.json(created, { status: 201 }) : fail("Trop de clés : supprimez-en une d'abord", 409);
});
