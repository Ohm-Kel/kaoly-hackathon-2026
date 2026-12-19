import { z } from "zod";
/** What a report must contain, from the screen or from another system. */
export const ReportBody = z.object({
  visitId: z.string(),
  source: z.enum(["voice", "form"]),
  outcome: z.enum(["repaired", "part_needed", "replace", "not_finished", "client_absent", "unresolved"]),
  minutes: z.number().int().min(1).max(1440).nullable(),
  parts: z.array(z.object({ ref: z.string().max(40), qty: z.number().min(0.1).max(50), certain: z.boolean() })).max(20),
  observations: z.string().max(4000).nullable(),
  summary: z.string().max(4000).nullable(),
  transcript: z.array(z.object({ role: z.enum(["assistant", "technician"]), text: z.string().max(4000) })).max(60).default([]),
});
