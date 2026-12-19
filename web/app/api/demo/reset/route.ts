/** Puts the demonstration back to its first state, for everyone. Only the CEO's post reaches it, with the team code.
 *  Removes what visitors entered for Brévane: never company files, never another company's account. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { clearAll } from "@/lib/db/store";
import { codeMatches } from "@/lib/phone";
const Body = z.object({ confirm: z.literal(true), code: z.string().max(40) });
export const POST = (req: Request) => handle(async () => {
  const { code } = Body.parse(await req.json()), team = process.env.DEMO_CALL_CODE?.trim();
  if (!team) return fail("Le code de l'équipe n'est pas configuré", 503);
  if (!codeMatches(code, team)) { await new Promise((r) => setTimeout(r, 1000)); return fail("Code incorrect", 403); } // slows down guessing
  await clearAll();
  return Response.json({ ok: true });
});
