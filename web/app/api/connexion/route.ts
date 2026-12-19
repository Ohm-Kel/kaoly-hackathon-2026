import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { getVisits, SNAPSHOT_DATE } from "@/lib/db/visits";
import { AccessError, codeOpens, strictCodes, deviceCookie, knowsBrevane, seal, sessionCookie, sessionOf } from "@/lib/session";
import type { Session } from "@/lib/roles";
export const dynamic = "force-dynamic";

/** The technicians with at least one visit today. */
async function technicians() {
  const today = (await getVisits()).filter((v) => v.date === SNAPSHOT_DATE);
  return [...new Map(today.map((v) => [v.technician.id, { id: v.technician.id, name: v.technician.name, branch: v.branch }])).values()].sort((a, b) => a.name.localeCompare(b.name));
}

const guard = (req: Request) => { if (!knowsBrevane(req)) throw new AccessError(401, "Connectez-vous d'abord avec le compte Brévane"); };
const cookies = (...values: string[]) => { const h = new Headers(); for (const v of values) h.append("set-cookie", v); return h; };
export const GET = (req: Request) => handle(async () => { guard(req); return Response.json({ session: sessionOf(req), technicians: await technicians(), strict: strictCodes() }); });
const missed = new Map<string, number[]>(); // wrong codes of the last minutes
const Body = z.object({ role: z.enum(["direction", "regulation", "technicien", "bureau"]), technicianId: z.string().max(20).optional(), code: z.string().max(10).optional() });
export const POST = (req: Request) => handle(async () => {
  guard(req);
  const { role, technicianId, code = "" } = Body.parse(await req.json());
  const session: Session = { role };
  if (role === "technicien") {
    const who = (await technicians()).find((t) => t.id === technicianId);
    if (!who) return fail("Choisissez votre nom dans la liste", 422);
    const now = Date.now(), tries = (missed.get(who.id) ?? []).filter((t) => now - t < 15 * 60_000);
    if (strictCodes() && tries.length >= 5) return fail("Trop d'essais. Réessayez dans quinze minutes, ou demandez au bureau", 429);
    if (!codeOpens(who.id, code)) { missed.set(who.id, [...tries, now]); return fail(/^\d{5}$/.test(code) ? "Code incorrect" : "Entrez vos 5 chiffres", 422); }
    missed.delete(who.id);
    Object.assign(session, { technicianId: who.id, name: who.name });
  }
  return Response.json({ session }, { headers: cookies(sessionCookie(seal(session)), deviceCookie()) });
});
export const DELETE = () => handle(async () => Response.json({ session: null }, { headers: cookies(sessionCookie("", 0), deviceCookie(true)) }));
