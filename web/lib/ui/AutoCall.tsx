"use client";
import { useEffect, useState } from "react";
import { call } from "./api";
const KEY = "brevane-appel-auto";
/** The team code, kept for this browser tab only once automatic calls are on. Null means off. */
export function useAutoCall() {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => { try { setCode(sessionStorage.getItem(KEY)); } catch { /* storage blocked: stays off */ } }, []);
  const change = (next: string | null) => {
    setCode(next);
    try { if (next) sessionStorage.setItem(KEY, next); else sessionStorage.removeItem(KEY); } catch { /* works until the tab is closed */ }
  };
  return [code, change] as const;
}
/** Only a visit that has just ended is called automatically; older ones ring on the screen. */
export const justEnded = (slotEnd: string, now: string) => Date.parse(`${now}:00Z`) - Date.parse(`${slotEnd}:00Z`) <= 30 * 60_000;

export function AutoCallSwitch({ code, onChange }: { code: string | null; onChange: (code: string | null) => void }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function activate() {
    setBusy(true); setError(null);
    try { await call("/api/calls/code", { code: typed.trim() }); onChange(typed.trim()); setTyped(""); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  if (code) return <div className="card row between"><span><b>Appel automatique activé</b><br /><span className="small mute">À la fin d'un créneau sans compte rendu, l'assistant appelle le téléphone de l'équipe.</span></span><button className="btn" onClick={() => onChange(null)}>Désactiver</button></div>;
  return <details className="card"><summary>Appel automatique au téléphone</summary><form className="stack" onSubmit={(e) => { e.preventDefault(); activate(); }}>
    <p className="small mute" style={{ margin: 0 }}>À la fin d'un créneau sans compte rendu, l'assistant appelle de lui-même le téléphone de l'équipe. Aucun numéro du fichier Brévane n'est appelé.</p>
    <label className="field"><span>Code de l'équipe</span><input inputMode="numeric" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
    {error && <div className="err" role="alert">{error}</div>}
    <button className="btn" disabled={busy || !typed.trim()}>Activer</button></form></details>;
}
