import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { createKey, revokeKey } from "@/lib/connect";
import { companyOf, decide, planJob, remindCompany, saveClients, saveSettings, saveTech, space } from "@/lib/org";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => handle(async () => Response.json(await space(companyOf(req))));
const Act = z.object({ do: z.enum(["clients", "technician", "visit", "settings", "decide", "remind", "key", "revoke"]), with: z.unknown() });
/** One action in the company's own workspace. The company comes from the session, never from the request. */
export const POST = (req: Request) => handle(async () => {
  const id = companyOf(req), { do: act, with: body } = Act.parse(await req.json());
  if (act === "clients") return Response.json(await saveClients(id, body));
  if (act === "technician") return Response.json(await saveTech(id, body));
  if (act === "visit") return Response.json(await planJob(id, body));
  if (act === "settings") return Response.json(await saveSettings(id, body));
  if (act === "decide") return Response.json(await decide(id, body));
  if (act === "remind") {
    const r = await remindCompany(id, true);
    if (!r.waiting) return fail("Rien n'attend en ce moment", 409);
    return r.office || r.direction ? Response.json(r) : fail("Un rappel vient déjà de partir, ou les e-mails sont au repos. Réessayez plus tard", 429);
  }
  if (act === "revoke") { await revokeKey(z.object({ id: z.string().max(100) }).parse(body).id, id); return Response.json({ ok: true }); }
  const key = await createKey(z.object({ name: z.string().trim().min(1).max(60) }).parse(body).name, id);
  return key ? Response.json(key, { status: 201 }) : fail("Trop de clés : supprimez-en une d'abord", 409);
});
