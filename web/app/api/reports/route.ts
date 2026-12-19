import { z } from "zod";
import { handle } from "@/lib/api";
import { ReportBody } from "@/lib/db/reportBody";
import { saveReport } from "@/lib/db/reports";
import { list } from "@/lib/db/store";
import { getVisit } from "@/lib/db/visits";
import { AccessError, guardVisit, sessionOf } from "@/lib/session";
import { CHECKED, UNSURE } from "@/lib/ui/labels";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => handle(async () => {
  if (sessionOf(req)?.role === "technicien") throw new AccessError(403, "Votre poste n'a pas accès à cette information");
  return Response.json({ reports: await list("reports") });
});

const Body = ReportBody.extend({ partsChecked: z.literal(true).optional() }); // the office confirms by hand the parts the voice report left open
export const POST = (req: Request) => handle(async () => {
  const { partsChecked, ...body } = Body.parse(await req.json());
  guardVisit(req, await getVisit(body.visitId));
  if (partsChecked) {
    if (sessionOf(req)?.role === "technicien") throw new AccessError(403, "Seul le bureau confirme les pièces");
    body.parts = body.parts.map((p) => ({ ...p, certain: true }));
    if (body.summary?.startsWith(UNSURE)) body.summary = CHECKED + body.summary.slice(UNSURE.length);
  }
  return Response.json(await saveReport(body), { status: 201 });
});
