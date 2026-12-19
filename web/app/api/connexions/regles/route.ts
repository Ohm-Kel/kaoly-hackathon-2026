import { z } from "zod";
import { handle } from "@/lib/api";
import { put } from "@/lib/db/store";
import { RULES_ID } from "@/lib/rules";
const n = (min: number, max: number) => z.number().int().min(min, `au moins ${min}`).max(max, `au plus ${max}`);
const Body = z.object({ callDelay: n(0, 240), attempts: n(1, 5), gap: n(10, 240), remindAfter: n(1, 168), escalateAfter: n(1, 336) })
  .refine((r) => r.escalateAfter >= r.remindAfter, { path: ["escalateAfter"], message: "la direction est prévenue après le bureau, pas avant" });
export const POST = (req: Request) => handle(async () => {
  const rules = Body.parse(await req.json());
  await put("follow_ups", { ...rules, id: RULES_ID, visitId: "", kind: "rules" });
  return Response.json({ rules });
});
