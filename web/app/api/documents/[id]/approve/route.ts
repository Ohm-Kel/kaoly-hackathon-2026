import { after } from "next/server";
import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { decideDraft, get, put } from "@/lib/db/store";
import { pastVisit } from "@/lib/intelligence/lundi";
import { mailClient } from "@/lib/mail";
import { euros } from "@/lib/ui/labels";
import { sessionOf } from "@/lib/session";
import { getVisit, setStatus } from "@/lib/db/visits";
const CEO_LIMIT = 20_000, TO_SIGN = "À signer par la présidente";
const Body = z.object({
  decision: z.enum(["approved", "rejected"]),
  totalHT: z.number().positive().max(1_000_000).optional(), // only for quotes, where a person sets the price
  note: z.string().max(1000).optional(),
});
export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const role = ({ bureau: "office", direction: "ceo" } as Record<string, string>)[sessionOf(req)?.role ?? ""]; // who decides comes from the sign-in, never from the request
  if (!role) return fail("Connectez-vous comme bureau ou direction", 401);
  const draft = await get("drafts", (await ctx.params).id);
  if (!draft) return fail("Document introuvable", 404);
  if (draft.status !== "pending") return fail("Ce document a déjà été traité", 409);
  const { decision, totalHT, note } = Body.parse(await req.json());
  if (totalHT !== undefined && draft.kind !== "quote") return fail("Le prix d'une facture vient du barème et ne se modifie pas ici", 400);
  const total = totalHT ?? draft.totalHT;
  if (decision === "approved") {
    if (total === null) return fail("Saisissez le prix du devis avant de valider", 422);
    if (draft.kind === "invoice" && draft.level === "red") return fail("Corrigez les points en rouge avant de valider", 422);
    if (draft.kind === "quote" && total > CEO_LIMIT && role !== "ceo") {
      // The office sets the price; only the president can approve it.
      const waiting = { ...draft, totalHT: total, level: "orange" as const, lines: [{ ...draft.lines[0], amount: total }], checks: [{ level: "orange" as const, text: `${TO_SIGN} : ${euros(total)} HT, au-delà de 20 000 €` }, ...draft.checks.filter((c) => !c.text.startsWith(TO_SIGN) && c.level !== "red")] };
      if (!(await decideDraft(draft, waiting))) return fail("Ce document a déjà été traité ou vient de changer", 409);
      return Response.json({ draft: waiting, toSign: true });
    }
  }
  const at = new Date().toISOString();
  const updated = {
    ...draft, status: decision, totalHT: total, decidedBy: role, decidedAt: at,
    lines: draft.kind === "quote" && total !== null ? [{ ...draft.lines[0], amount: total }] : draft.lines,
  };
  if (!(await decideDraft(draft, updated))) return fail("Ce document a déjà été traité ou vient de changer", 409);
  await put("approvals", { id: crypto.randomUUID(), targetId: draft.id, target: "draft", decision, role, note: note ?? null, createdAt: at });
  if (decision === "approved" && draft.kind === "invoice" && (await getVisit(draft.visitId))) await setStatus(draft.visitId, "completed");
  if (decision === "approved") {
    const customer = (await getVisit(draft.visitId) ?? pastVisit(draft.visitId))?.customer.name;
    if (customer) after(() => mailClient(updated, customer)); // the customer's copy, once the answer has gone out
  }
  return Response.json({ draft: updated });
});
