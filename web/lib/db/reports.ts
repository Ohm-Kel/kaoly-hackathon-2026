import { after } from "next/server";
import { mailOffice } from "../mail";
import { buildDrafts } from "../pricing/drafts";
import type { Draft, Report, VisitStatus } from "../types";
import { get, put } from "./store";
import { getVisit, setStatus } from "./visits";

export class ReportError extends Error { constructor(public status: number, message: string) { super(message); } }
const NEXT: Partial<Record<Report["outcome"], VisitStatus>> = { not_finished: "in_progress", part_needed: "awaiting_part" };

/** Saves a report from the screen or from the phone, and prepares its priced drafts for the office. */
export async function saveReport(body: Omit<Report, "id" | "createdAt">): Promise<{ report: Report; drafts: Draft[] }> {
  const visit = await getVisit(body.visitId);
  if (!visit) throw new ReportError(404, "Intervention introuvable");
  const ids = [`FAC-${visit.id}`, `DEV-${visit.id}`];
  const existing = await Promise.all(ids.map((id) => get("drafts", id)));
  if (existing.some((d) => d?.status === "approved")) throw new ReportError(409, "Un document de cette intervention est déjà validé");

  const report: Report = { ...body, id: `CR-${visit.id}`, createdAt: new Date().toISOString() };
  const drafts = buildDrafts(visit, report);
  await put("reports", report);
  for (const d of drafts) await put("drafts", d);
  // A corrected report may no longer justify an earlier draft: withdraw it instead of leaving it approvable.
  for (const old of existing)
    if (old && !drafts.some((d) => d.id === old.id)) await put("drafts", { ...old, status: "rejected", decidedBy: "Remplacé par un nouveau compte rendu", decidedAt: report.createdAt });
  await setStatus(visit.id, NEXT[report.outcome] ?? "report_submitted");
  after(() => mailOffice(visit, report, drafts)); // once the answer has gone out
  return { report, drafts };
}
