import { handle } from "@/lib/api";
import { list } from "@/lib/db/store";
import { getVisits } from "@/lib/db/visits";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => {
  const [drafts, reports, visits] = await Promise.all([list("drafts"), list("reports"), getVisits()]);
  const documents = drafts.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((draft) => ({
    draft, visit: visits.find((v) => v.id === draft.visitId) ?? null, report: reports.find((r) => r.id === draft.reportId) ?? null,
  }));
  return Response.json({ documents });
});
