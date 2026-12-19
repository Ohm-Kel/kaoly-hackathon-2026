import { handle } from "@/lib/api";
import { getVisits, SNAPSHOT_DATE } from "@/lib/db/visits";
import { sessionOf } from "@/lib/session";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => handle(async () => {
  const me = sessionOf(req), visits = await getVisits();
  return Response.json({ snapshotDate: SNAPSHOT_DATE, visits: me?.role === "technicien" ? visits.filter((v) => v.technician.id === me.technicianId) : visits });
});
