"use client";
import { Check, Phone, PhoneCall as InCall, PhoneOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PhoneCall, Visit } from "../types";
import { call as api, useApi } from "./api";
import { Button, cardClass, cn, Failure, Field, inputClass } from "./kit";
import { Waves } from "./VoiceOrb";
const STATE: Record<PhoneCall["state"], string> = {
  calling: "Le téléphone sonne", talking: "Appel en cours", done: "Compte rendu envoyé au bureau",
  unanswered: "Pas de réponse", failed: "L'appel n'a pas pu partir", incomplete: "Appel terminé sans compte rendu",
};
/** Starts a real call and shows the conversation as it happens. */
export function PhoneScreen({ visit, autoCode = null, onDone, onScreen, onMissed, onCode, link, free = false }: { link?: string; free?: boolean; onCode?: (code: string) => void; onMissed?: () => void; visit: Pick<Visit, "id">; autoCode?: string | null; onDone: () => void; onScreen: () => void }) {
  const [code, setCode] = useState(autoCode ?? "");
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const { data, error: lost } = useApi<{ call: PhoneCall }>(id ? (link ? `${link}?call=${id}` : `/api/calls/${id}`) : null, over ? 0 : 1500);
  const call = id && data?.call.id === id ? data.call : null;
  const ended = call !== null && call.state !== "calling" && call.state !== "talking";
  const end = useRef<HTMLLIElement>(null);
  const missed = autoCode !== null && (call?.state === "unanswered" || call?.state === "incomplete");
  useEffect(() => { if (ended) setOver(true); }, [ended]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (missed) onMissed?.(); }, [missed]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [call?.messages.length]);
  const kept = useRef<string | null>(null); // a code that worked is kept for this tab, for the next calls
  useEffect(() => () => { if (kept.current && autoCode === null) onCode?.(kept.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const dialled = useRef(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (autoCode !== null && !dialled.current) { dialled.current = true; start(); } }, []);
  async function start() {
    setBusy(true); setError(null); setOver(false);
    try { setId((await api<{ call: PhoneCall }>(link ?? "/api/calls", link ? { do: "call", with: {} } : { visitId: visit.id, code })).call.id); if (!free) kept.current = code.trim(); }
    catch (e) { setId(null); setError((e as Error).message); } finally { setBusy(false); }
  }
  const state = call?.state ?? "calling";
  const Icon = state === "calling" ? Phone : state === "talking" ? InCall : state === "done" ? Check : PhoneOff;
  return <div className="grid gap-5">
    {((!id && !(autoCode !== null && busy)) || (ended && call.state !== "done")) && <form className={cn(cardClass, "grid gap-4 p-4")} onSubmit={(e) => { e.preventDefault(); start(); }}>
      <p>L'assistant appelle le téléphone de démonstration de l'équipe. Aucun numéro {link ? "saisi dans l'espace" : "du fichier Brévane"} n'est appelé.</p>
      {!free && <Field label="Code de l'équipe"><input className={cn(inputClass, "min-h-12 sm:text-base!")} inputMode="numeric" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} /></Field>}
      <Button type="submit" variant="primary" size="touch" busy={busy} disabled={!free && !code.trim()}>{busy ? "Numérotation…" : id ? "Rappeler" : "Appeler"}</Button></form>}
    {(id || (autoCode !== null && busy)) && <div className="flex items-center gap-4 glass rounded-3xl p-5" role="status">
      <span className="relative grid size-12 shrink-0 place-items-center" aria-hidden>{!ended && <Waves />}
        <span className={cn("relative grid size-12 place-items-center rounded-full", state === "done" ? "bg-good-ink text-white" : ended ? "bg-warn-soft text-warn-ink" : "orb text-white")}><Icon className="size-5" /></span></span>
      <b className="text-lg font-semibold">{STATE[state]}</b></div>}
    {call && call.messages.length > 0 && <ol className="grid max-h-[46vh] gap-2 overflow-y-auto" tabIndex={0} aria-label="Conversation en direct" aria-live="polite">{call.messages.map((m, i) =>
      <li key={i} className={cn("max-w-[88%] rounded-2xl px-3.5 py-2.5 whitespace-pre-line wrap-anywhere", m.role === "assistant" ? "justify-self-start border border-line bg-card" : "justify-self-end bg-accent-soft")}><span className="sr-only">{m.role === "assistant" ? "Assistant : " : "Technicien : "}</span>{m.text}</li>)}<li ref={end} aria-hidden /></ol>}
    {(error || (id && lost)) && <Failure message={(error ?? lost)!} />}
    {call?.state === "done" ? <Button variant="primary" size="touch" onClick={onDone}>Terminer</Button>
      : <Button size="touch" onClick={onScreen}>Répondre à l'écran à la place</Button>}
  </div>;
}
