import { fail, handle } from "@/lib/api";
import { guardVisit } from "@/lib/session";
import { getIntervention } from "@/lib/intelligence/interventions";
import { conversationBody, ConversationError, converse } from "@/lib/intelligence/conversation";

export const POST = (req: Request) => handle(async () => {
  const body = conversationBody.safeParse(await req.json());
  if (!body.success) return fail("Identifiant ou messages invalides.", 400);
  const { visitId, messages } = body.data;
  const visit = await getIntervention(visitId);
  if (!visit) return fail("Intervention introuvable.", 404);
  guardVisit(req, visit);
  try {
    return Response.json(await converse(visit, messages));
  } catch (error) {
    if (error instanceof ConversationError) return fail(error.message, error.status);
    throw error;
  }
});
