"use client";
import { Keyboard, Mic, SendHorizontal } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationReply, Draft, Item, Message, Report, ReportFacts, Visit } from "../types";
import { call, useApi } from "./api";
import { Button, cardClass, cn, Disclosure, Failure, inputClass } from "./kit";
import { ReportSummary } from "./ReportSummary";
import { VoiceOrb, type OrbState } from "./VoiceOrb";
import { canListen, listen, speak } from "./voice";

type Phase = "thinking" | "speaking" | "listening" | "waiting" | "sending" | "failed";
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** The spoken report. Typing works at any moment, and the tap form is always one button away. */
export function CallScreen({ visit, link, onDone, onForm }: {
  link?: { route: string; items: Item[] }; // another company: its own address and price list
  visit: Pick<Visit, "id" | "equipment" | "expectedPart">; onDone: (r: { report: Report; drafts: Draft[] }) => void;
  onForm: (facts: ReportFacts | null, transcript: Message[]) => void;
}) {
  const catalogue = useApi<{ parts: { ref: string; label: string }[] }>(link ? null : "/api/catalogue").data?.parts ?? link?.items ?? [], route = link?.route;
  const [messages, setMessages] = useState<Message[]>([]);
  const [phase, setPhase] = useState<Phase>("thinking");
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(false); // the browser says when the microphone really starts
  const [voice, setVoice] = useState(true); // false once the microphone is refused or missing
  const [facts, setFacts] = useState<ReportFacts | null>(null);
  const mic = useRef<ReturnType<typeof listen> | null>(null);
  const hush = useRef<() => void>(() => {});
  const turn = useRef(0); // ignores whatever comes back after a newer turn or after leaving
  const retry = useRef<() => void>(() => {});
  const done = useRef(onDone);
  done.current = onDone;

  const quiet = () => { hush.current(); mic.current?.cancel(); mic.current = null; };

  const submit = useCallback(async (report: ReportFacts, transcript: Message[], id: number) => {
    setPhase("sending"); setError(null);
    retry.current = () => submit(report, transcript, id);
    try {
      const { outcome, minutes, parts, observations, summary } = report;
      const saved = route ? await call<{ report: Report; drafts: Draft[] }>(route, { do: "send", with: { outcome, minutes, items: parts.map(({ ref, qty }) => ({ ref, qty })), unlisted: observations, text: summary, transcript: transcript.slice(-60) } })
        : await call<{ report: Report; drafts: Draft[] }>("/api/reports", { visitId: visit.id, source: "voice", outcome, minutes, parts, observations, summary, transcript: transcript.slice(-60) });
      if (turn.current === id) done.current(saved);
    } catch (e) { if (turn.current === id) { setError((e as Error).message); setPhase("failed"); } }
  }, [visit.id, route]);

  const answer = useRef<(text: string) => void>(() => {});
  const hear = useCallback(() => {
    const id = turn.current;
    if (!canListen()) { setVoice(false); setPhase("waiting"); return; }
    setHeard(""); setMicOn(false); setPhase("listening");
    mic.current = listen((t) => { if (turn.current === id) { setMicOn(true); setHeard(t); } }, (text, problem) => {
      if (turn.current !== id) return;
      mic.current = null;
      if (text) return answer.current(text);
      if (problem === "not-allowed" || problem === "service-not-allowed" || problem === "audio-capture") setVoice(false);
      setHeard(""); setPhase("waiting");
    }, () => turn.current === id && setMicOn(true));
  }, []);

  const ask = useCallback(async (history: Message[]) => {
    const id = ++turn.current;
    quiet(); setMessages(history); setHeard(""); setError(null); setPhase("thinking");
    retry.current = () => ask(history);
    try {
      const r = await (route ? call<ConversationReply>(route, { do: "talk", with: { messages: history } }) : call<ConversationReply>("/api/conversation", { visitId: visit.id, messages: history }));
      if (turn.current !== id) return;
      const next: Message[] = [...history, { role: "assistant", text: r.reply }];
      setMessages(next); setFacts(r.report); setPhase("speaking");
      if (r.done && r.report) return submit(r.report, next, id); // confirmed: saved at once, not after a goodbye that may be cut short
      hush.current = speak(r.reply, () => { if (turn.current === id) hear(); });
    } catch (e) { if (turn.current === id) { setError((e as Error).message); setPhase("failed"); } }
  }, [visit.id, route, hear, submit]);

  answer.current = (text) => { const t = text.trim(); if (t) { setTyped(""); ask([...messages, { role: "technician", text: t }]); } };
  useEffect(() => { ask([]); return () => { turn.current++; quiet(); }; }, [ask]);

  const last = messages.at(-1);
  const open = phase === "speaking" || phase === "listening" || phase === "waiting";
  const review = last?.role === "assistant" && last.text.startsWith("Bilan");
  // Nobody can spell a catalogue code aloud: offer the likely parts from the technician's own words, they choose.
  const needsRef = open && last?.role === "assistant" && /référence/i.test(last.text) && !review;
  const said = new Set(plain([typed, ...messages.filter((m) => m.role === "technician").map((m) => m.text)].join(" ")).split(/[^a-z0-9]+/).filter((w) => w.length > 3));
  const brand = plain(visit.equipment?.brand ?? "");
  const likely = !needsRef ? [] : catalogue.map((p) => {
    const words = plain(p.label).split(/[^a-z0-9]+/), hits = words.filter((w) => w.length > 3 && w !== brand && said.has(w)).length;
    return { ...p, score: (p.ref === visit.expectedPart ? 10 : 0) + (hits ? hits * 2 + (brand && words.includes(brand) ? 3 : 0) : 0) };
  }).filter((p) => p.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);

  const orb: OrbState = phase === "thinking" ? (messages.length ? "processing" : "connecting") : phase === "listening" ? (micOn ? "listening" : "opening")
    : phase === "waiting" ? (review ? "confirm" : "waiting") : phase === "failed" ? "error" : phase;
  // Once confirmed, the summary stays in place, locked: a double tap must not land on whatever would replace it.
  const before = messages.at(-2);
  const sendingReview = phase === "thinking" && last?.role === "technician" && before?.role === "assistant" && before.text.startsWith("Bilan") ? before : null;
  const summary = review ? last : sendingReview;
  const earlier = messages.slice(0, last?.role === "assistant" ? -1 : undefined);
  const label = (ref: string) => catalogue.find((p) => p.ref === ref)?.label ?? ref;

  return <div className="grid gap-5">
    <div className={cn("relative z-0 grid justify-items-center gap-6 overflow-hidden px-2 text-center", summary ? "pb-0" : "-mx-4 px-6 pt-2 pb-4")}>
      <VoiceOrb state={orb} small={!!summary} />
      <div aria-live="polite" className="w-full">
        {last?.role === "assistant" && !review && <p className="text-[1.625rem] leading-tight font-semibold tracking-[-0.03em] whitespace-pre-line wrap-anywhere">{last.text}</p>}
        {last?.role === "assistant" && review && <p className="text-[1.75rem] leading-tight font-semibold tracking-[-0.035em]">C'est bien ça ?</p>}
        {last?.role === "technician" && <p className="text-lg text-mute wrap-anywhere">« {last.text} »</p>}
        {heard && <p className="mt-3 text-lg text-accent-ink wrap-anywhere">« {heard} »</p>}
      </div>
      {voice && phase === "listening" && micOn && !review && <Round label="J'ai fini de parler" onClick={() => mic.current?.stop()}><span className="size-6 rounded-md bg-ink" /></Round>}
      {voice && phase === "waiting" && !review && <Round go label="Parler" onClick={hear}><Mic className="size-8" strokeWidth={1.75} /></Round>}
    </div>
    {error && <Failure message={error} />}
    {phase === "failed" && <Button variant="primary" size="touch" onClick={() => retry.current()}>Réessayer</Button>}
    {summary && <section className={cn(cardClass, "grid animate-enter gap-4 p-4")} aria-label="Compte rendu à confirmer">
      <h2 className="text-lg font-semibold">Compte rendu à confirmer</h2>
      {facts && <ReportSummary report={facts} label={label} />}
      {!facts && <p className="whitespace-pre-line wrap-anywhere">{summary.text}</p>}
      {(open || sendingReview) && <><Button variant="go" size="touch" className="min-h-15 text-lg" busy={!!sendingReview} onClick={() => answer.current("Oui, je confirme")}>Oui, je confirme</Button>
        {voice && phase === "waiting" && <Button size="touch" onClick={hear}><Mic className="size-5" aria-hidden />Corriger à voix haute</Button>}
        {voice && phase === "listening" && micOn && <Button size="touch" onClick={() => mic.current?.stop()}>J'ai fini de parler</Button>}</>}
      {facts && <Disclosure label="Texte lu par l'assistant"><p className="text-sm whitespace-pre-line text-mute wrap-anywhere">{summary.text}</p></Disclosure>}</section>}
    {likely.length > 0 && <div className="grid gap-2" role="group" aria-label="Pièces possibles"><p className="font-semibold">Choisis la pièce posée</p>
      {likely.map((p) => <Button size="touch" className="justify-start text-left" key={p.ref} onClick={() => answer.current(p.ref.startsWith("FLUID-") ? `La pièce posée est ${p.ref}` : `La pièce posée est ${p.ref}, une seule`)}>
        <span className="min-w-0 py-2 wrap-anywhere">{p.ref.startsWith("FLUID-") ? "" : "1 × "}{p.label}<span className="block text-sm font-normal text-mute">{p.ref}</span></span></Button>)}
      <Button size="touch" onClick={() => answer.current("Je n'ai pas la référence")}>Aucune de celles-ci</Button></div>}
    {!voice && <p className="text-sm text-mute">Le micro n'est pas disponible ici. Réponds par écrit, c'est pareil.</p>}
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (open) answer.current(typed); }}>
      <input className={cn(inputClass, "min-h-13 min-w-0 flex-1 rounded-[1.625rem] px-5! sm:text-base!")} aria-label="Répondre par écrit" placeholder="Ou écris ta réponse" value={typed} maxLength={1000}
        onChange={(e) => { setTyped(e.target.value); if (phase === "listening") { mic.current?.cancel(); mic.current = null; setHeard(""); setPhase("waiting"); } }} />
      <Button type="submit" size="touch" aria-label="Envoyer" disabled={!open || !typed.trim()}><SendHorizontal className="size-5" aria-hidden /></Button></form>
    {earlier.length > 0 && <Disclosure label="Début de la conversation"><ol className="grid gap-2 text-sm">{earlier.map((m, i) => <li key={i} className={cn("max-w-[88%] rounded-2xl px-3.5 py-2 whitespace-pre-line wrap-anywhere", m.role === "assistant" ? "justify-self-start border border-line bg-card" : "justify-self-end bg-accent-soft")}>
      <span className="sr-only">{m.role === "assistant" ? "Assistant : " : "Toi : "}</span>{m.text}</li>)}</ol></Disclosure>}
    <Button variant="ghost" size="touch" disabled={phase === "sending"} onClick={() => onForm(facts, messages)}><Keyboard className="size-5" aria-hidden />Remplir à la main</Button>
  </div>;
}

/** The big round control of the call: speak, or stop speaking. */
function Round({ label, go, onClick, children }: { label: string; go?: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="group grid justify-items-center gap-2.5 rounded-3xl px-4 py-1 font-medium"><span className={cn("grid size-20 place-items-center rounded-full ring-8 transition duration-150 group-active:scale-95 motion-reduce:transform-none", go ? "bg-accent-ink text-white ring-accent/20 group-hover:bg-[#3d4a33]" : "border border-line bg-card ring-white/60 group-hover:bg-hover")} aria-hidden>{children}</span>{label}</button>;
}
