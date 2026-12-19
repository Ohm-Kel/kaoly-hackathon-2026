/** Prepares one invoice draft per repair with no invoice found. Nothing is sent: each draft is still checked by a person. */
import { handle } from "@/lib/api";
import { put } from "@/lib/db/store";
import { prepareForgotten } from "@/lib/intelligence/lundi";
import { sessionOf } from "@/lib/session";
export const POST = (req: Request) => handle(async () => {
  const prepared = await prepareForgotten();
  await put("approvals", { id: crypto.randomUUID(), targetId: "REC-factures-a-faire", target: "recommendation", decision: "approved", role: sessionOf(req)?.role === "direction" ? "ceo" : "office", note: null, createdAt: new Date().toISOString() });
  return Response.json({ prepared });
});
