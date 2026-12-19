import { fail, handle } from "@/lib/api";
import { requireKey } from "@/lib/connect";
import { getInterventions, SNAPSHOT_DATE } from "@/lib/intelligence/interventions";
export const dynamic = "force-dynamic";
/** Planned visits with our checks. Optional filters: ?date=2026-12-01&branch=Lyon */
export const GET = (req: Request) => handle(async () => {
  await requireKey(req);
  const q = new URL(req.url).searchParams, date = q.get("date"), branch = q.get("branch");
  if (branch && !["Paris", "Lyon"].includes(branch)) return fail("branch : Paris ou Lyon", 400);
  const visits = (await getInterventions()).filter((v) => (!date || v.date === date) && (!branch || v.branch === branch))
    .map(({ id, date, slot, branch, status, type, customer, technician, expectedPart, preflight }) => ({ id, date, slot, branch, status, type, client: { id: customer.id, name: customer.name }, technicianId: technician.id, expectedPart, needed: preflight.necessity.status, reason: preflight.necessity.reason, proof: preflight.necessity.evidence }));
  return Response.json({ snapshotDate: SNAPSHOT_DATE, visits });
});
