"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationReply, Draft, Message, Report, ReportFacts, Visit } from "../types";
import { call, useApi } from "./api";
import { canListen, listen, speak } from "./voice";

type Phase = "thinking" | "speaking" | "listening" | "waiting" | "sending" | "failed";
const PHASE: Record<Phase, string> = {
  thinking: "L'assistant réfléchit", speaking: "L'assistant parle", listening: "Je t'écoute",
  waiting: "À toi de répondre", sending: "Envoi au bureau", failed: "La réponse n'est pas passée",
};
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** The spoken report. Typing works at any moment, and the tap form is always one button away. */
export function CallScreen({ visit, onDone, onForm }: {
  visit: Visit; onDone: (r: { report: Report; drafts: Draft[] }) => void;
  onForm: (facts: ReportFacts | null, transcript: Message[]) => void;
}) {
  const catalogue = useApi<{ parts: { ref: string; label: string }[] }>("/api/catalogue").data?.parts ?? [];
  const [messages, setMessages] = useState<Message[]>([]);
  const [phase, setPhase] = useState<Phase>("thinking");
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [voice, setVoice] = useState(true); // false once the microphone is refused or missing
  const [facts, setFacts] = useState<ReportFacts | null>(null);
  const mic = useRef<ReturnType<typeof listen> | null>(null);
  const hush = useRef<() => void>(() => {});
  const turn = useRef(0); // ignores whatever comes back after a newer turn or after leaving
  const retry = useRef<() => void>(() => {});
  const end = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const quiet = () => { hush.current(); mic.current?.cancel(); mic.current = null; };

  const submit = useCallback(async (report: ReportFacts, transcript: Message[], id: number) => {
    setPhase("sending"); setError(null);
    retry.current = () => submit(report, transcript, id);
    try {
      const { outcome, minutes, parts, observations, summary } = report;
      const saved = await call<{ report: Report; drafts: Draft[] }>("/api/reports", { visitId: visit.id, source: "voice", outcome, minutes, parts, observations, summary, transcript: transcript.slice(-60) });
      if (turn.current === id) done.current(saved);
    } catch (e) { if (turn.current === id) { setError((e as Error).message); setPhase("failed"); } }
  }, [visit.id]);

  const answer = useRef<(text: string) => void>(() => {});
  const hear = useCallback(() => {
    const id = turn.current;
    if (!canListen()) { setVoice(false); setPhase("waiting"); return; }
    setHeard(""); setPhase("listening");
    mic.current = listen((t) => turn.current === id && setHeard(t), (text, problem) => {
      if (turn.current !== id) return;
      mic.current = null;
      if (text) return answer.current(text);
      if (problem === "not-allowed" || problem === "service-not-allowed" || problem === "audio-capture") setVoice(false);
      setHeard(""); setPhase("waiting");
    });
  }, []);

  const ask = useCallback(async (history: Message[]) => {
    const id = ++turn.current;
    quiet(); setMessages(history); setHeard(""); setError(null); setPhase("thinking");
    retry.current = () => ask(history);
    try {
      const r = await call<ConversationReply>("/api/conversation", { visitId: visit.id, messages: history });
      if (turn.current !== id) return;
      const next: Message[] = [...history, { role: "assistant", text: r.reply }];
      setMessages(next); setFacts(r.report); setPhase("speaking");
      hush.current = speak(r.reply, () => {
        if (turn.current !== id) return;
        if (r.done && r.report) submit(r.report, next, id); else hear();
      });
    } catch (e) { if (turn.current === id) { setError((e as Error).message); setPhase("failed"); } }
  }, [visit.id, hear, submit]);

  answer.current = (text) => { const t = text.trim(); if (t) { setTyped(""); ask([...messages, { role: "technician", text: t }]); } };
  useEffect(() => { ask([]); return () => { turn.current++; quiet(); }; }, [ask]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages, heard]);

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

  return <div className="stack">
    <div className="row between callbar" role="status"><b>{PHASE[phase]}</b>{phase === "listening" && <span className="mic" aria-hidden />}</div>
    <div className="talk" aria-live="polite">
      {messages.map((m, i) => <p key={i} className={m.role}>{m.text}</p>)}
      {heard && <p className="technician draft">{heard}</p>}
      <div ref={end} />
    </div>
    {error && <div className="err" role="alert">{error}</div>}
    {phase === "failed" && <button type="button" className="btn main big" onClick={() => retry.current()}>Réessayer</button>}
    {likely.length > 0 && <div className="stack" role="group" aria-label="Pièces possibles"><b>Choisis la pièce posée</b>
      {likely.map((p) => <button type="button" className="btn" key={p.ref} onClick={() => answer.current(p.ref.startsWith("FLUID-") ? `La pièce posée est ${p.ref}` : `La pièce posée est ${p.ref}, une seule`)}>{p.ref.startsWith("FLUID-") ? "" : "1 × "}{p.label}<span className="small mute">&nbsp;({p.ref})</span></button>)}
      <button type="button" className="btn" onClick={() => answer.current("Je n'ai pas la référence")}>Aucune de celles-ci</button></div>}
    {review && open && <button type="button" className="btn main big" onClick={() => answer.current("Oui, je confirme")}>Oui, je confirme</button>}
    {voice && phase === "waiting" && <button type="button" className="btn main big" onClick={hear}>Parler</button>}
    {voice && phase === "listening" && <button type="button" className="btn big" onClick={() => mic.current?.stop()}>J'ai fini de parler</button>}
    {!voice && <p className="small mute" style={{ margin: 0 }}>Le micro n'est pas disponible ici. Réponds par écrit, c'est pareil.</p>}
    <form className="row" onSubmit={(e) => { e.preventDefault(); if (open) answer.current(typed); }}>
      <input style={{ flex: "1 1 180px", width: "auto" }} aria-label="Répondre par écrit" placeholder="Ou écris ta réponse" value={typed} maxLength={1000}
        onChange={(e) => { setTyped(e.target.value); if (phase === "listening") { mic.current?.cancel(); mic.current = null; setHeard(""); setPhase("waiting"); } }} />
      <button className="btn" disabled={!open || !typed.trim()}>Envoyer</button></form>
    <button type="button" className="btn" disabled={phase === "sending"} onClick={() => onForm(facts, messages)}>Remplir à la main</button>
  </div>;
}
