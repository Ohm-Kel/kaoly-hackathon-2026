import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { list, put } from "@/lib/db/store";
import { mailLate, mailReady } from "@/lib/mail";
import { lateLetters } from "@/lib/relances";
import { sessionOf } from "@/lib/session";
export const dynamic = "force-dynamic";
const target = (customer: string) => `RELANCE-${customer}`;
const sent = async () => new Map((await list("approvals")).filter((a) => a.targetId.startsWith("RELANCE-")).map((a) => [a.targetId, a.createdAt]));
export const GET = () => handle(async () => { const done = await sent(); return Response.json({ mail: mailReady(), letters: lateLetters().map((l) => ({ ...l, sentAt: done.get(target(l.customerId)) ?? null })) }); });
/** A person has read this letter and sends it. One at a time. */
export const POST = (req: Request) => handle(async () => {
  const { customerId } = z.object({ customerId: z.string().max(40) }).parse(await req.json()), letter = lateLetters().find((l) => l.customerId === customerId);
  if (!letter) return fail("Client introuvable dans les relances", 404);
  if (!mailReady()) return fail("Le courriel n'est pas configuré", 503);
  if ((await sent()).has(target(customerId))) return fail("Cette relance est déjà partie", 409);
  if (!(await mailLate(letter))) return fail("Trop de courriels cette heure-ci. Réessayez plus tard", 429);
  const sentAt = new Date().toISOString();
  await put("approvals", { id: target(customerId), targetId: target(customerId), target: "recommendation", decision: "approved", role: sessionOf(req)?.role === "direction" ? "ceo" : "office", note: "relance envoyée", createdAt: sentAt });
  return Response.json({ sentAt });
});
