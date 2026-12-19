import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { decideDraft, get, put } from "@/lib/db/store";
import { setStatus } from "@/lib/db/visits";
const Body = z.object({
  decision: z.enum(["approved", "rejected"]),
  role: z.enum(["office", "ceo"]),
  totalHT: z.number().positive().max(1_000_000).optional(), // only for quotes, where a person sets the price
  note: z.string().max(1000).optional(),
});
export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const draft = await get("drafts", (await ctx.params).id);
  if (!draft) return fail("Document introuvable", 404);
  if (draft.status !== "pending") return fail("Ce document a déjà été traité", 409);
  const { decision, role, totalHT, note } = Body.parse(await req.json());
  if (totalHT !== undefined && draft.kind !== "quote") return fail("Le prix d'une facture vient du barème et ne se modifie pas ici", 400);
  const total = totalHT ?? draft.totalHT;
  if (decision === "approved") {
    if (total === null) return fail("Saisissez le prix du devis avant de valider", 422);
    if (draft.kind === "invoice" && draft.level === "red") return fail("Corrigez les points en rouge avant de valider", 422);
    if (draft.kind === "quote" && total > 20_000 && role !== "ceo") return fail("Au-delà de 20 000 €, la présidente doit signer", 403);
  }
  const at = new Date().toISOString();
  const updated = {
    ...draft, status: decision, totalHT: total, decidedBy: role, decidedAt: at,
    lines: draft.kind === "quote" && total !== null ? [{ ...draft.lines[0], amount: total }] : draft.lines,
  };
  if (!(await decideDraft(draft, updated))) return fail("Ce document a déjà été traité ou vient de changer", 409);
  await put("approvals", { id: crypto.randomUUID(), targetId: draft.id, target: "draft", decision, role, note: note ?? null, createdAt: at });
  if (decision === "approved" && draft.kind === "invoice") await setStatus(draft.visitId, "completed");
  return Response.json({ draft: updated });
});
