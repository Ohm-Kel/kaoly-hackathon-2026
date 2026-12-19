/** Puts the demonstration back to its first state. Only removes what visitors entered here, never company data. */
import { z } from "zod";
import { handle } from "@/lib/api";
import { clearAll } from "@/lib/db/store";
const Body = z.object({ confirm: z.literal(true) });
export const POST = (req: Request) => handle(async () => {
  Body.parse(await req.json());
  await clearAll();
  return Response.json({ ok: true });
});
