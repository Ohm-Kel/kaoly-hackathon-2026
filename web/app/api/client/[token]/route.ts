/** The customer's reply to a quote. The signed link is the only way in. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { answerQuote, get } from "@/lib/db/store";
import { answerJobQuote } from "@/lib/org";
import { readClientToken } from "@/lib/session";
const Body = z.object({ answer: z.enum(["accepted", "declined"]) });
export const POST = (req: Request, ctx: { params: Promise<{ token: string }> }) => handle(async () => {
  const id = readClientToken((await ctx.params).token);
  if (id?.startsWith("ORG-")) { const { answer } = Body.parse(await req.json()); await answerJobQuote(id, answer); return Response.json({ answer }); }
  const draft = id ? await get("drafts", id) : null;
  if (!draft || draft.status !== "approved" || draft.kind !== "quote") return fail("Ce devis n'est pas disponible", 404);
  const { answer } = Body.parse(await req.json());
  if (!(await answerQuote(draft, { ...draft, clientAnswer: answer, clientAnswerAt: new Date().toISOString() }))) return fail("Vous avez déjà répondu à ce devis", 409);
  return Response.json({ answer });
});
