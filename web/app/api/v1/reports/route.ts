import { z } from "zod";
import { handle } from "@/lib/api";
import { requireKey } from "@/lib/connect";
import { ReportBody } from "@/lib/db/reportBody";
import { saveReport } from "@/lib/db/reports";
const Body = ReportBody.omit({ source: true, transcript: true, summary: true }).extend({ observations: z.string().max(4000).nullable().default(null), minutes: ReportBody.shape.minutes.default(null), parts: z.array(z.object({ ref: z.string().max(40), qty: z.number().min(0.1).max(50).default(1) })).max(20).default([]) });
/** Another system sends a technician's report and gets the priced drafts. A person still approves them in the office. */
export const POST = (req: Request) => handle(async () => {
  await requireKey(req);
  const body = Body.parse(await req.json());
  return Response.json(await saveReport({ ...body, parts: body.parts.map((p) => ({ ...p, certain: true })), source: "form", summary: null, transcript: [] }), { status: 201 });
});
