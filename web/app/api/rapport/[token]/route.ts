/** A technician of a company tells one visit: by voice, by phone or by hand. The signed link is the only way in. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { readDictation } from "@/lib/intelligence/dictation";
import { converseJob, countReading, reportPage, saveJobReport } from "@/lib/org";
import { getCall, origin, phoneOpen } from "@/lib/phone";
import { placeCall } from "@/lib/placeCall";
import { readReportToken } from "@/lib/session";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const Act = z.object({ do: z.enum(["read", "send", "talk", "call"]), with: z.unknown() });
const Talk = z.object({ messages: z.array(z.object({ role: z.enum(["assistant", "technician"]), text: z.string().trim().min(1).max(2000) })).max(40) });
type Ctx = { params: Promise<{ token: string }> };
/** The phone line, or one call of this visit as it happens. */
export const GET = (req: Request, ctx: Ctx) => handle(async () => {
  const id = readReportToken((await ctx.params).token), asked = new URL(req.url).searchParams.get("call");
  if (!id) return fail("Ce lien n'est pas valable", 404);
  if (!asked) return Response.json({ open: phoneOpen() });
  const call = await getCall(asked);
  if (!call || call.visitId !== id) return fail("Appel introuvable", 404);
  const { ready: _, ...shown } = call;
  return Response.json({ call: shown });
});
export const POST = (req: Request, ctx: Ctx) => handle(async () => {
  const id = readReportToken((await ctx.params).token);
  if (!id) return fail("Ce lien n'est pas valable", 404);
  const { do: act, with: body } = Act.parse(await req.json());
  if (act === "send") { await saveJobReport(id, body); return Response.json({ sent: true }, { status: 201 }); }
  const { job } = await reportPage(id);
  if (job.docs.some((d) => d.status === "approved")) return fail("Un document de cette visite est déjà validé", 409);
  if (act === "talk") return Response.json(await converseJob(id, Talk.parse(body).messages));
  if (act === "call") return phoneOpen() ? placeCall(id, origin(req)) : fail("Les appels au téléphone sont fermés : répondez à l'écran", 503);
  const { text } = z.object({ text: z.string().trim().min(3).max(2000) }).parse(body);
  const reading = await readDictation(text, job.subject, await countReading(id));
  return reading ? Response.json(reading) : fail("L'assistant ne répond pas : remplissez les champs à la main", 502);
});
