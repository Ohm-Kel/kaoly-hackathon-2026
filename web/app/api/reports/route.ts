import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { get, list, put } from "@/lib/db/store";
import { getVisit, setStatus } from "@/lib/db/visits";
import { buildDrafts } from "@/lib/pricing/drafts";
import { CHECKED, UNSURE } from "@/lib/ui/labels";
import type { Report, VisitStatus } from "@/lib/types";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => Response.json({ reports: await list("reports") }));

const Body = z.object({
  visitId: z.string(),
  source: z.enum(["voice", "form"]),
  outcome: z.enum(["repaired", "part_needed", "replace", "not_finished", "client_absent", "unresolved"]),
  minutes: z.number().int().min(1).max(1440).nullable(),
  parts: z.array(z.object({ ref: z.string().max(40), qty: z.number().min(0.1).max(50), certain: z.boolean() })).max(20),
  observations: z.string().max(4000).nullable(),
  summary: z.string().max(4000).nullable(),
  transcript: z.array(z.object({ role: z.enum(["assistant", "technician"]), text: z.string().max(4000) })).max(60).default([]),
  partsChecked: z.literal(true).optional(), // the office confirms by hand the parts the voice report left open
});
const NEXT: Partial<Record<Report["outcome"], VisitStatus>> = { not_finished: "in_progress", part_needed: "awaiting_part" };

export const POST = (req: Request) => handle(async () => {
  const { partsChecked, ...body } = Body.parse(await req.json());
  if (partsChecked) {
    body.parts = body.parts.map((p) => ({ ...p, certain: true }));
    if (body.summary?.startsWith(UNSURE)) body.summary = CHECKED + body.summary.slice(UNSURE.length);
  }
  const visit = await getVisit(body.visitId);
  if (!visit) return fail("Intervention introuvable", 404);
  const ids = [`FAC-${visit.id}`, `DEV-${visit.id}`];
  const existing = await Promise.all(ids.map((id) => get("drafts", id)));
  if (existing.some((d) => d?.status === "approved")) return fail("Un document de cette intervention est déjà validé", 409);

  const report: Report = { ...body, id: `CR-${visit.id}`, createdAt: new Date().toISOString() };
  const drafts = buildDrafts(visit, report);
  await put("reports", report);
  for (const d of drafts) await put("drafts", d);
  // A corrected report may no longer justify an earlier draft: withdraw it instead of leaving it approvable.
  for (const old of existing)
    if (old && !drafts.some((d) => d.id === old.id)) await put("drafts", { ...old, status: "rejected", decidedBy: "Remplacé par un nouveau compte rendu", decidedAt: report.createdAt });
  await setStatus(visit.id, NEXT[report.outcome] ?? "report_submitted");
  return Response.json({ report, drafts }, { status: 201 });
});
