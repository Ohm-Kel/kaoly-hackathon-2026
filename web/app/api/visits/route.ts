import { handle } from "@/lib/api";
import { list } from "@/lib/db/store";
import { getVisits, SNAPSHOT_DATE } from "@/lib/db/visits";
import { sessionOf } from "@/lib/session";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => handle(async () => {
  const me = sessionOf(req), [all, reports] = await Promise.all([getVisits(), list("reports")]);
  const visits = me?.role === "technicien" ? all.filter((v) => v.technician.id === me.technicianId) : all, done = new Set(reports.filter((r) => r.outcome !== "not_finished").map((r) => r.visitId));
  return Response.json({ snapshotDate: SNAPSHOT_DATE, visits, reported: visits.filter((v) => done.has(v.id)).map((v) => v.id) });
});
