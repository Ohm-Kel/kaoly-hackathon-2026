import { z } from "zod";
import { handle } from "@/lib/api";
import { saveReport } from "@/lib/db/reports";
import { list } from "@/lib/db/store";
import { CHECKED, UNSURE } from "@/lib/ui/labels";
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
export const POST = (req: Request) => handle(async () => {
  const { partsChecked, ...body } = Body.parse(await req.json());
  if (partsChecked) {
    body.parts = body.parts.map((p) => ({ ...p, certain: true }));
    if (body.summary?.startsWith(UNSURE)) body.summary = CHECKED + body.summary.slice(UNSURE.length);
  }
  return Response.json(await saveReport(body), { status: 201 });
});
