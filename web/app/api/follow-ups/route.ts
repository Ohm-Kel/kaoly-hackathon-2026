/** Which visits have passed their time slot without a report? Those are the ones the AI calls about. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { list, put } from "@/lib/db/store";
import { getVisit, getVisits } from "@/lib/db/visits";
import type { FollowUp } from "@/lib/types";
export const dynamic = "force-dynamic";
const Clock = z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/, "format attendu : 2026-12-01T10:05");

export const GET = (req: Request) => handle(async () => {
  const q = new URL(req.url).searchParams;
  const now = Clock.parse(q.get("now"));
  const technician = q.get("technician");
  const [visits, reports, snoozes] = await Promise.all([getVisits(), list("reports"), list("follow_ups")]);
  const reported = new Set(reports.filter((r) => r.outcome !== "not_finished").map((r) => r.visitId));
  const until = new Map(snoozes.flatMap((s): [string, string][] => "snoozedUntil" in s ? [[s.visitId, s.snoozedUntil]] : []));
  const followUps: FollowUp[] = visits
    .filter((v) => ["scheduled", "ready", "in_progress", "awaiting_report"].includes(v.status))
    .filter((v) => !technician || v.technician.id === technician)
    .map((v) => ({ visitId: v.id, technicianId: v.technician.id, customer: v.customer.name, slotEnd: `${v.date}T${v.slot.split("-")[1]}` }))
    .filter((f) => f.slotEnd <= now && !reported.has(f.visitId) && (until.get(f.visitId) ?? "") <= now)
    .sort((a, b) => b.slotEnd.localeCompare(a.slotEnd)); // the visit that just ended first, while it is fresh
  return Response.json({ now, followUps });
});

const Snooze = z.object({ visitId: z.string(), until: Clock });
export const POST = (req: Request) => handle(async () => {
  const { visitId, until } = Snooze.parse(await req.json());
  if (!(await getVisit(visitId))) return fail("Intervention introuvable", 404);
  await put("follow_ups", { id: visitId, visitId, snoozedUntil: until });
  return Response.json({ visitId, until });
});
