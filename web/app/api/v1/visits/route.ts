import { fail, handle } from "@/lib/api";
import { requireKey } from "@/lib/connect";
import { addVisit } from "@/lib/db/added";
import { companyVisits, planJob } from "@/lib/org";
import { getInterventions, SNAPSHOT_DATE } from "@/lib/intelligence/interventions";
export const dynamic = "force-dynamic";
/** Planned visits with our checks. Optional filters: ?date=2026-12-01&branch=Lyon */
export const GET = (req: Request) => handle(async () => {
  const company = await requireKey(req);
  if (company) return Response.json({ visits: await companyVisits(company) });
  const q = new URL(req.url).searchParams, date = q.get("date"), branch = q.get("branch");
  if (branch && !["Paris", "Lyon"].includes(branch)) return fail("branch : Paris ou Lyon", 400);
  const visits = (await getInterventions()).filter((v) => (!date || v.date === date) && (!branch || v.branch === branch))
    .map(({ id, date, slot, branch, status, type, customer, technician, expectedPart, preflight }) => ({ id, date, slot, branch, status, type, client: { id: customer.id, name: customer.name }, technicianId: technician.id, expectedPart, needed: preflight.necessity.status, reason: preflight.necessity.reason, proof: preflight.necessity.evidence }));
  return Response.json({ snapshotDate: SNAPSHOT_DATE, visits });
});
/** Plans a visit for a customer sent with POST /api/v1/clients. */
export const POST = (req: Request) => handle(async () => {
  const company = await requireKey(req), json = await req.json();
  return Response.json({ visit: company ? await planJob(company, json) : await addVisit(json) }, { status: 201 });
});
