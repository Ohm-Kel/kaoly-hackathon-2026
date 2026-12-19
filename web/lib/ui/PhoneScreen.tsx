"use client";
import { useEffect, useRef, useState } from "react";
import type { PhoneCall, Visit } from "../types";
import { call as api, useApi } from "./api";
const STATE: Record<PhoneCall["state"], string> = {
  calling: "Le téléphone sonne", talking: "Appel en cours", done: "Compte rendu envoyé au bureau",
  unanswered: "Pas de réponse", failed: "L'appel n'a pas pu partir", incomplete: "Appel terminé sans compte rendu",
};
/** Starts a real call and shows the conversation as it happens. */
export function PhoneScreen({ visit, autoCode = null, onDone, onScreen }: { visit: Visit; autoCode?: string | null; onDone: () => void; onScreen: () => void }) {
  const [code, setCode] = useState(autoCode ?? "");
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const { data, error: lost } = useApi<{ call: PhoneCall }>(id ? `/api/calls/${id}` : null, over ? 0 : 1500);
  const call = id && data?.call.id === id ? data.call : null;
  const ended = call !== null && call.state !== "calling" && call.state !== "talking";
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ended) setOver(true); }, [ended]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [call?.messages.length]);
  const dialled = useRef(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (autoCode && !dialled.current) { dialled.current = true; start(); } }, []);
  async function start() {
    setBusy(true); setError(null); setOver(false);
    try { setId((await api<{ call: PhoneCall }>("/api/calls", { visitId: visit.id, code })).call.id); }
    catch (e) { setId(null); setError((e as Error).message); } finally { setBusy(false); }
  }
  return <div className="stack">
    {((!id && !(autoCode && busy)) || (ended && call.state !== "done")) && <form className="card stack" onSubmit={(e) => { e.preventDefault(); start(); }}>
      <p style={{ margin: 0 }}>L'assistant appelle le téléphone de démonstration de l'équipe. Aucun numéro du fichier Brévane n'est appelé.</p>
      <label className="field"><span>Code de l'équipe</span><input inputMode="numeric" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} /></label>
      <button className="btn main big" disabled={busy || !code.trim()}>{busy ? "Numérotation…" : id ? "Rappeler" : "Appeler"}</button></form>}
    {(id || (autoCode && busy)) && <div className="row between callbar" role="status"><b>{STATE[call?.state ?? "calling"]}</b>{!ended && <span className="mic" aria-hidden />}</div>}
    {call && call.messages.length > 0 && <div className="talk" aria-live="polite">{call.messages.map((m, i) => <p key={i} className={m.role}>{m.text}</p>)}<div ref={end} /></div>}
    {(error || (id && lost)) && <div className="err" role="alert">{error ?? lost}</div>}
    {call?.state === "done" ? <button className="btn main big" onClick={onDone}>Terminer</button>
      : <button className="btn" onClick={onScreen}>Répondre à l'écran à la place</button>}
  </div>;
}
