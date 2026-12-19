import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { getVisits, SNAPSHOT_DATE } from "@/lib/db/visits";
import { COOKIE, LASTS, seal, sessionOf } from "@/lib/session";
import type { Session } from "@/lib/roles";
export const dynamic = "force-dynamic";

/** The technicians with at least one visit today. */
async function technicians() {
  const today = (await getVisits()).filter((v) => v.date === SNAPSHOT_DATE);
  return [...new Map(today.map((v) => [v.technician.id, { id: v.technician.id, name: v.technician.name, branch: v.branch }])).values()].sort((a, b) => a.name.localeCompare(b.name));
}
const cookie = (value: string, age: number) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${process.env.VERCEL ? "; Secure" : ""}`;

export const GET = (req: Request) => handle(async () => Response.json({ session: sessionOf(req), technicians: await technicians() }));
const Body = z.object({ role: z.enum(["direction", "regulation", "technicien", "bureau"]), technicianId: z.string().max(20).optional() });
export const POST = (req: Request) => handle(async () => {
  const { role, technicianId } = Body.parse(await req.json());
  const session: Session = { role };
  if (role === "technicien") {
    const who = (await technicians()).find((t) => t.id === technicianId);
    if (!who) return fail("Choisissez votre nom dans la liste", 422);
    Object.assign(session, { technicianId: who.id, name: who.name });
  }
  return Response.json({ session }, { headers: { "set-cookie": cookie(seal(session), LASTS) } });
});
export const DELETE = () => handle(async () => Response.json({ session: null }, { headers: { "set-cookie": cookie("", 0) } }));
