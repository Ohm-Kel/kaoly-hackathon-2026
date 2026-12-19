/** A call ended without a report: plan the next one, or hand over to the office after the last. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { list, put } from "@/lib/db/store";
import { getVisit } from "@/lib/db/visits";
import { mailNoReport } from "@/lib/mail";
import { getRules, plusMinutes } from "@/lib/rules";
import { guardVisit } from "@/lib/session";
import type { PhoneCall } from "@/lib/types";
const Body = z.object({ visitId: z.string().max(40), now: z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/) });
export const POST = (req: Request) => handle(async () => {
  const { visitId, now } = Body.parse(await req.json());
  const visit = await getVisit(visitId);
  if (!visit) return fail("Intervention introuvable", 404);
  guardVisit(req, visit);
  const [rows, rules] = await Promise.all([list("follow_ups"), getRules()]);
  const calls = rows.filter((c): c is PhoneCall => "kind" in c && c.kind === "call" && c.visitId === visitId);
  const made = calls.filter((c) => c.state === "unanswered" || c.state === "incomplete").length;
  if (!made || calls.some((c) => c.state === "calling" || c.state === "talking" || c.state === "done")) return fail("Aucun appel manqué pour cette visite", 409);
  const last = made >= rules.attempts, until = last ? `${now.slice(0, 10)}T23:59` : plusMinutes(now, rules.gap);
  await put("follow_ups", { id: visitId, visitId, snoozedUntil: until, missed: true });
  if (last) await mailNoReport(visit, made);
  return Response.json({ made, attempts: rules.attempts, next: last ? null : until });
});
