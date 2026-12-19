/** One turn of the phone conversation: what the technician said comes in, what to say next goes out. */
import { after } from "next/server";
import { fail, handle } from "@/lib/api";
import { saveReport } from "@/lib/db/reports";
import { converse } from "@/lib/intelligence/conversation";
import { getIntervention } from "@/lib/intelligence/interventions";
import { fromTwilio, getCall, hangUp, listenAfter, oneMoment, origin, putCall, resume, spoken } from "@/lib/phone";
import { converseJob, saveTalk } from "@/lib/org";
import type { ConversationReply, Message, PhoneCall, ReportFacts } from "@/lib/types";
export const maxDuration = 30;
const MAX_TURNS = 9; // trial accounts stop a call after ten exchanges
const PATIENCE = 3000; // they also drop it when we take more than five seconds to answer
const LATER = "Je n'ai pas pu terminer ton compte rendu. Ouvre l'application pour le finir. Au revoir.";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
interface Talker { turn: (messages: Message[]) => Promise<ConversationReply>; save: (report: ReportFacts, transcript: Message[]) => Promise<unknown> }
/** Brévane's technicians, or the technician of another company: the same call, each with its own questions and prices. */
async function talker(visitId: string): Promise<Talker | null> {
  if (visitId.startsWith("ORG-")) return { turn: (m) => converseJob(visitId, m), save: (r, t) => saveTalk(visitId, r, t) };
  const visit = await getIntervention(visitId);
  return visit && { turn: (m) => converse(visit, m), save: (r, transcript) => saveReport({ ...r, visitId, source: "voice", transcript }) };
}
type Turn = { call: PhoneCall; answer: Response };

async function takeTurn(next: PhoneCall, to: Talker, heard: string, base: string): Promise<Turn> {
  const messages: Message[] = next.messages.length ? [...next.messages, { role: "technician", text: heard }] : [];
  let turn;
  try { turn = await to.turn(messages); } catch (e) {
    console.error("Phone turn failed", (e as Error).message); // the sentence is not kept: the technician says it again
    return { call: next, answer: listenAfter("Excuse-moi, je n'ai pas bien compris. Tu peux répéter ?", next.id, base) };
  }
  const transcript: Message[] = [...messages, { role: "assistant", text: turn.reply }];
  const call = { ...next, silences: 0, messages: transcript };
  if (!turn.done || !turn.report) return { call, answer: listenAfter(turn.reply, call.id, base) };
  try { await to.save(turn.report, transcript); } catch (e) {
    console.error("Phone report not saved", (e as Error).message);
    return { call: { ...call, state: "incomplete" }, answer: hangUp(LATER) };
  }
  return { call: { ...call, state: "done" }, answer: hangUp("Merci, c'est envoyé au bureau. Bonne route !") };
}

export const POST = (req: Request) => handle(async () => {
  const started = Date.now();
  const fields = await fromTwilio(req);
  if (!fields) return fail("Signature invalide", 403);
  const query = new URL(req.url).searchParams, id = query.get("call") ?? "", base = origin(req);
  let call = await getCall(id);
  if (!call) return hangUp("Cet appel n'est plus valable. Au revoir.");

  if (query.get("wait")) { // the previous turn was slow: collect its answer
    while (call && !call.ready && Date.now() - started < PATIENCE) { await sleep(250); call = await getCall(id); }
    if (!call) return hangUp(LATER);
    const { ready, ...rest } = call;
    if (ready) { await putCall({ ...rest, turns: rest.turns + 1 }); return resume(ready); }
    return Date.now() - Date.parse(call.startedAt) > 8 * 60_000 ? hangUp(LATER) : oneMoment(id, base, "");
  }
  if (call.state === "done") return hangUp("Ton compte rendu est déjà envoyé. Au revoir.");
  const to = await talker(call.visitId);
  if (!to) return hangUp("Cet appel n'est plus valable. Au revoir.");

  const heard = fields.SpeechResult?.trim().slice(0, 1000) ?? "";
  const last = call.messages.at(-1);
  const next: PhoneCall = { ...call, state: "talking", turns: call.turns + 1 };
  if (next.turns > MAX_TURNS) { await putCall({ ...next, state: "incomplete" }); return hangUp(LATER); }
  if (last && !heard) {
    if (call.silences >= 1) { await putCall({ ...next, state: "incomplete" }); return hangUp("Je ne t'entends pas. Je te laisse finir dans l'application. Au revoir."); }
    await putCall({ ...next, silences: call.silences + 1 });
    return listenAfter(`Je n'ai pas entendu. ${last.text.startsWith("Bilan") ? "Tu confirmes le bilan ?" : spoken(last.text)}`, id, base);
  }
  const work = takeTurn(next, to, heard, base);
  const quick = await Promise.race([work, sleep(Math.max(0, PATIENCE - (Date.now() - started))).then(() => null)]);
  if (quick) { await putCall(quick.call); return quick.answer; }
  after(async () => { const late = await work; await putCall({ ...late.call, ready: await late.answer.text() }); });
  return oneMoment(id, base, "Un instant.");
});
