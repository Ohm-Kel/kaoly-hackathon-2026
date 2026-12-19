import { pastVisit } from "../intelligence/lundi";
import type { Draft, Report, Visit } from "../types";
import { list } from "./store";
import { getVisits } from "./visits";
export interface Doc { draft: Draft; visit: Visit | null; report: Report | null }
/** Every draft with its visit and report, the newest first. */
export async function documents(): Promise<Doc[]> {
  const [drafts, reports, visits] = await Promise.all([list("drafts"), list("reports"), getVisits()]);
  return drafts.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)).map((draft) => ({
    draft, visit: visits.find((v) => v.id === draft.visitId) ?? pastVisit(draft.visitId), report: reports.find((r) => r.id === draft.reportId) ?? null,
  }));
}
/** The same documents as another system reads them. */
export const documentList = async (status: string) => (await documents()).filter((d) => d.draft.status === status).map(({ draft, visit }) => ({
  id: draft.id, kind: draft.kind, visitId: draft.visitId, client: visit && { id: visit.customer.id, name: visit.customer.name }, lines: draft.lines, totalHT: draft.totalHT, status: draft.status, decidedBy: draft.decidedBy, decidedAt: draft.decidedAt, clientAnswer: draft.clientAnswer ?? null }));
