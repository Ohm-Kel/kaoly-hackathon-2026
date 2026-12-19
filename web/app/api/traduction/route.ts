/** Translates what the ready-made dictionary does not know. Signed-in visitors only, short texts, with a limit: each call costs money. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { FILE_CLIENTS } from "@/lib/connect";
import { sessionOf } from "@/lib/session";
import { toEnglish } from "@/lib/translate";
export const maxDuration = 30;
const Body = z.object({ texts: z.array(z.string().min(1).max(1500)).min(1).max(40) });
/** A customer's name is never translated. */
const NAMES = new Set(FILE_CLIENTS.map((c) => c.name.replace(/\s+/g, " ").trim()));
const known = new Map<string, string>(), recent: number[] = [];
export const POST = (req: Request) => handle(async () => {
  if (!sessionOf(req)) return fail("Connectez-vous d'abord", 401);
  const { texts } = Body.parse(await req.json()), fresh = [...new Set(texts.filter((t) => !known.has(t) && !NAMES.has(t)))];
  if (fresh.length) {
    const now = Date.now();
    while (recent.length && now - recent[0] > 60_000) recent.shift();
    if (recent.length >= 60) return fail("Trop de traductions à la fois. Réessayez dans une minute", 429);
    recent.push(now);
    const done = await toEnglish(fresh);
    if (!done) return fail("La traduction ne répond pas", 502);
    if (known.size > 5000) known.clear();
    fresh.forEach((t, i) => known.set(t, done[i]));
  }
  return Response.json({ texts: texts.map((t) => known.get(t) ?? t) });
});
