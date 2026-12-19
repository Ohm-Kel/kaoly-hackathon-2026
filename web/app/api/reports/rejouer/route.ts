/** Demonstration only: a technician replays one of their own visits. Nothing else is touched, and sent emails stay counted. */
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { list, remove } from "@/lib/db/store";
import { getVisit } from "@/lib/db/visits";
import { guardVisit, sessionOf } from "@/lib/session";
export const POST = (req: Request) => handle(async () => {
  const { visitId } = z.object({ visitId: z.string().max(40) }).parse(await req.json()), visit = await getVisit(visitId);
  if (!visit) return fail("Intervention introuvable", 404);
  if (sessionOf(req)?.role !== "technicien") return fail("Réservé au technicien de cette visite", 403);
  guardVisit(req, visit);
  const docs = [`FAC-${visitId}`, `DEV-${visitId}`], [rows, approvals] = await Promise.all([list("follow_ups"), list("approvals")]);
  await Promise.all([...docs.map((id) => remove("drafts", id)), ...approvals.filter((a) => docs.includes(a.targetId)).map((a) => remove("approvals", a.id)),
    ...rows.filter((r) => r.visitId === visitId && (r.id === visitId || ("kind" in r && (r.kind === "call" || r.kind === "arrival")))).map((r) => remove("follow_ups", r.id))]);
  await remove("visit_states", visitId);
  await remove("reports", `CR-${visitId}`); // last: until then the visit still counts as reported
  return Response.json({ visitId });
});
