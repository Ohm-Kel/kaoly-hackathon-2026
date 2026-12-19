import { after } from "next/server";
import { mailOffice } from "../mail";
import { buildDrafts } from "../pricing/drafts";
import { isByWeight, PARTS } from "../pricing/engine";
import type { Draft, Report, VisitStatus } from "../types";
import { get, put, replaceDraft } from "./store";
import { getVisit, setStatus } from "./visits";

export class ReportError extends Error { constructor(public status: number, message: string) { super(message); } }
const NEXT: Partial<Record<Report["outcome"], VisitStatus>> = { not_finished: "in_progress", part_needed: "awaiting_part" };

/** Saves a report from the screen or from the phone, and prepares its priced drafts for the office. */
export async function saveReport(body: Omit<Report, "id" | "createdAt">): Promise<{ report: Report; drafts: Draft[] }> {
  const visit = await getVisit(body.visitId);
  if (!visit) throw new ReportError(404, "Intervention introuvable");
  // Only refrigerant is sold by weight: half a pump cannot be fitted, nor invoiced.
  const split = body.parts.find((p) => !isByWeight(p.ref) && !Number.isInteger(p.qty));
  if (split) throw new ReportError(422, `La quantité doit être un nombre entier : ${PARTS[split.ref]?.[0] ?? split.ref}`);
  const ids = [`FAC-${visit.id}`, `DEV-${visit.id}`];
  const existing = await Promise.all(ids.map((id) => get("drafts", id)));
  if (existing.some((d) => d?.status === "approved")) throw new ReportError(409, "Un document de cette intervention est déjà validé");

  const report: Report = { ...body, id: `CR-${visit.id}`, createdAt: new Date().toISOString() };
  const drafts = buildDrafts(visit, report);
  // A corrected report may no longer justify an earlier draft: withdraw it instead of leaving it approvable.
  const withdrawn = existing.filter((old): old is Draft => !!old && !drafts.some((d) => d.id === old.id))
    .map((old): Draft => ({ ...old, status: "rejected", decidedBy: "Remplacé par un nouveau compte rendu", decidedAt: report.createdAt }));
  for (const d of [...drafts, ...withdrawn])
    if (!(await replaceDraft(existing.find((old) => old?.id === d.id) ?? null, d))) throw new ReportError(409, "Un document de cette intervention vient d'être traité. Rechargez la page");
  await put("reports", report);
  await setStatus(visit.id, NEXT[report.outcome] ?? "report_submitted");
  after(() => mailOffice(visit, report, drafts)); // once the answer has gone out
  return { report, drafts };
}
