import { fail, handle } from "@/lib/api";
import { requireKey } from "@/lib/connect";
import { companyDocuments } from "@/lib/org";
import { documents } from "@/lib/db/documents";
export const dynamic = "force-dynamic";
/** Approved invoices and quotes, ready for the accounting tool. ?status=pending or rejected for the others. */
export const GET = (req: Request) => handle(async () => {
  const company = await requireKey(req);
  const status = new URL(req.url).searchParams.get("status") ?? "approved";
  if (!["approved", "pending", "rejected"].includes(status)) return fail("status : approved, pending ou rejected", 400);
  if (company) return Response.json({ documents: await companyDocuments(company, status) });
  return Response.json({ documents: (await documents()).filter((d) => d.draft.status === status).map(({ draft, visit }) => ({
    id: draft.id, kind: draft.kind, visitId: draft.visitId, client: visit && { id: visit.customer.id, name: visit.customer.name }, lines: draft.lines, totalHT: draft.totalHT, status: draft.status, decidedBy: draft.decidedBy, decidedAt: draft.decidedAt, clientAnswer: draft.clientAnswer ?? null })) });
});
