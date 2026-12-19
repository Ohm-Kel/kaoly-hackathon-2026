/** A technician of a company writes the report of one visit. The signed link is the only way in. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { readDictation } from "@/lib/intelligence/dictation";
import { countReading, reportPage, saveJobReport } from "@/lib/org";
import { readReportToken } from "@/lib/session";
const Act = z.object({ do: z.enum(["read", "send"]), with: z.unknown() });
export const POST = (req: Request, ctx: { params: Promise<{ token: string }> }) => handle(async () => {
  const id = readReportToken((await ctx.params).token);
  if (!id) return fail("Ce lien n'est pas valable", 404);
  const { do: act, with: body } = Act.parse(await req.json());
  if (act === "send") { await saveJobReport(id, body); return Response.json({ sent: true }, { status: 201 }); }
  const { text } = z.object({ text: z.string().trim().min(3).max(2000) }).parse(body), { job } = await reportPage(id);
  const reading = await readDictation(text, job.subject, await countReading(id));
  return reading ? Response.json(reading) : fail("L'assistant ne répond pas : remplissez les champs à la main", 502);
});
