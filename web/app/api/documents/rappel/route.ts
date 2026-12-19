import { fail, handle } from "@/lib/api";
import { remind } from "@/lib/rules";
/** "Remind now": the same emails as the morning round, without waiting for the delay. */
export const POST = () => handle(async () => {
  const done = await remind(true);
  if (!done.mail) return fail("Le courriel n'est pas configuré", 503);
  if (!done.waiting) return fail("Aucun document en attente", 409);
  if (!done.sent.bureau && !done.sent.direction) return fail("Un rappel vient déjà de partir. Réessayez dans une minute", 429);
  return Response.json(done);
});
