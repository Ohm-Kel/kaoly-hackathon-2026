/** One turn of the phone conversation: what the technician said comes in, what to say next goes out. */
import { fail, handle } from "@/lib/api";
import { saveReport } from "@/lib/db/reports";
import { converse } from "@/lib/intelligence/conversation";
import { getIntervention } from "@/lib/intelligence/interventions";
import { fromTwilio, getCall, hangUp, listenAfter, putCall, spoken } from "@/lib/phone";
import type { ConversationReply, Message } from "@/lib/types";
export const maxDuration = 30;
const MAX_TURNS = 9; // the operator's trial accounts stop a call after ten exchanges
const LATER = "Je n'ai pas pu terminer ton compte rendu. Ouvre l'application pour le finir. Au revoir.";

export const POST = (req: Request) => handle(async () => {
  const fields = await fromTwilio(req);
  if (!fields) return fail("Signature invalide", 403);
  const call = await getCall(new URL(req.url).searchParams.get("call") ?? "");
  const visit = call && (await getIntervention(call.visitId));
  if (!call || !visit) return hangUp("Cet appel n'est plus valable. Au revoir.");
  if (call.state === "done") return hangUp("Ton compte rendu est déjà envoyé. Au revoir.");

  const heard = fields.SpeechResult?.trim().slice(0, 1000) ?? "";
  const last = call.messages.at(-1);
  const next = { ...call, state: "talking" as const, turns: call.turns + 1 };
  if (next.turns > MAX_TURNS) { await putCall({ ...next, state: "incomplete" }); return hangUp(LATER); }
  if (last && !heard) {
    if (call.silences >= 1) { await putCall({ ...next, state: "incomplete" }); return hangUp("Je ne t'entends pas. Je te laisse finir dans l'application. Au revoir."); }
    await putCall({ ...next, silences: call.silences + 1 });
    return listenAfter(`Je n'ai pas entendu. ${last.text.startsWith("Bilan") ? "Tu confirmes le bilan ?" : spoken(last.text)}`, call.id);
  }
  const messages: Message[] = last ? [...call.messages, { role: "technician", text: heard }] : [];
  let answer: ConversationReply;
  try {
    // The operator drops the call after fifteen seconds without an answer from us.
    answer = await Promise.race([converse(visit, messages), new Promise<never>((_, no) => setTimeout(() => no(new Error("slow")), 12_000))]);
  } catch (e) {
    console.error("Phone turn failed", (e as Error).message);
    await putCall(next); // the sentence is not kept: the technician says it again
    return listenAfter("Excuse-moi, je n'ai pas bien compris. Tu peux répéter ?", call.id);
  }
  const transcript: Message[] = [...messages, { role: "assistant", text: answer.reply }];
  if (!answer.done || !answer.report) {
    await putCall({ ...next, silences: 0, messages: transcript });
    return listenAfter(answer.reply, call.id);
  }
  try {
    await saveReport({ ...answer.report, visitId: visit.id, source: "voice", transcript });
  } catch (e) {
    console.error("Phone report not saved", (e as Error).message);
    await putCall({ ...next, state: "incomplete", messages: transcript });
    return hangUp(LATER);
  }
  await putCall({ ...next, state: "done", messages: transcript });
  return hangUp("Merci, c'est envoyé au bureau. Bonne route !");
});
