/** Checks the team code, so that automatic calls can be switched on in this browser. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { codeMatches, phoneConfig } from "@/lib/phone";
const Body = z.object({ code: z.string().max(40) });
export const POST = (req: Request) => handle(async () => {
  const config = phoneConfig();
  if (!config) return fail("Le téléphone n'est pas configuré", 503);
  return codeMatches(Body.parse(await req.json()).code, config.code) ? Response.json({ ok: true }) : fail("Code incorrect", 403);
});
