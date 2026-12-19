/** Which visits should be over by now, without a report? Those are the ones the AI calls about. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { list, put, remove } from "@/lib/db/store";
import { getVisit, getVisits } from "@/lib/db/visits";
import { guardVisit, sessionOf } from "@/lib/session";
import { expectedEnd, usualMinutes } from "@/lib/durations";
import { getRules, plusMinutes } from "@/lib/rules";
import type { Arrival, FollowUp } from "@/lib/types";
export const dynamic = "force-dynamic";
const Clock = z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/, "format attendu : 2026-12-01T10:05");

export const GET = (req: Request) => handle(async () => {
  const q = new URL(req.url).searchParams;
  const now = Clock.parse(q.get("now"));
  const me = sessionOf(req);
  const technician = me?.role === "technicien" ? me.technicianId : q.get("technician");
  const [visits, reports, snoozes, rules] = await Promise.all([getVisits(), list("reports"), list("follow_ups"), getRules()]);
  const missed = new Set(snoozes.flatMap((s) => "snoozedUntil" in s && s.missed ? [s.visitId] : []));
  const reported = new Set(reports.filter((r) => r.outcome !== "not_finished").map((r) => r.visitId));
  const until = new Map(snoozes.flatMap((s): [string, string][] => "snoozedUntil" in s ? [[s.visitId, s.snoozedUntil]] : []));
  const arrivals = new Map(snoozes.filter((s): s is Arrival => "kind" in s && s.kind === "arrival").map((a) => [a.visitId, a.at]));
  const open = visits
    .filter((v) => ["scheduled", "ready", "in_progress", "awaiting_report"].includes(v.status))
    .filter((v) => !technician || v.technician.id === technician)
    .map((v): FollowUp => {
      const arrivedAt = arrivals.get(v.id) ?? null, end = expectedEnd(v, arrivedAt ?? undefined);
      return { retry: missed.has(v.id), visitId: v.id, technicianId: v.technician.id, customer: v.customer.name, end, arrivedAt, usual: usualMinutes(v), dueAt: plusMinutes(end, rules.callDelay) };
    });
  const followUps = open
    .filter((f) => f.dueAt <= now && !reported.has(f.visitId) && (until.get(f.visitId) ?? "") <= now)
    .sort((a, b) => b.end.localeCompare(a.end)); // the visit that just ended first, while it is fresh
  return Response.json({ now, followUps, onSite: open.filter((f) => f.arrivedAt && !reported.has(f.visitId)) });
});

const Snooze = z.union([z.object({ visitId: z.string(), until: Clock }), z.object({ visitId: z.string(), arrivedAt: Clock.nullable() })]);
export const POST = (req: Request) => handle(async () => {
  const body = Snooze.parse(await req.json()), { visitId } = body;
  const visit = await getVisit(visitId);
  if (!visit) return fail("Intervention introuvable", 404);
  guardVisit(req, visit);
  if ("arrivedAt" in body) { // null takes it back, after a wrong tap
    const id = `ARRIVEE-${visitId}`;
    if (!body.arrivedAt) { await remove("follow_ups", id); return Response.json({ visitId, arrivedAt: null }); }
    if (!body.arrivedAt.startsWith(visit.date)) return fail("L'arrivée doit être le jour de la visite", 400);
    await put("follow_ups", { id, visitId, kind: "arrival", at: body.arrivedAt });
    const end = expectedEnd(visit, body.arrivedAt), followUp: FollowUp = { retry: false, visitId, technicianId: visit.technician.id, customer: visit.customer.name, end, arrivedAt: body.arrivedAt, usual: usualMinutes(visit), dueAt: plusMinutes(end, (await getRules()).callDelay) };
    return Response.json({ visitId, arrivedAt: body.arrivedAt, followUp });
  }
  await put("follow_ups", { id: visitId, visitId, snoozedUntil: body.until });
  return Response.json({ visitId, until: body.until });
});
