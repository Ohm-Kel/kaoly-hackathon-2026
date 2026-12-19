"use client";
import { PhoneCall, PhoneIncoming } from "lucide-react";
import { useEffect, useState } from "react";
import { call } from "./api";
import { Button, cardClass, cn, Disclosure, Failure, Field, IconTile, inputClass } from "./kit";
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
  if (code) return <div className={cn(cardClass, "flex flex-wrap items-center gap-3.5 p-4")}><IconTile icon={PhoneCall} tone="good" />
    <p className="min-w-0 flex-1 basis-48"><b className="font-semibold">Appel automatique activé</b><span className="block text-sm text-mute">À la fin prévue d'une visite sans compte rendu, l'assistant appelle le téléphone de l'équipe.</span></p>
    <Button onClick={() => onChange(null)}>Désactiver</Button></div>;
  return <div className={cn(cardClass, "px-4 py-2")}><Disclosure label="Appel automatique au téléphone"><form className="grid gap-4 pb-2" onSubmit={(e) => { e.preventDefault(); activate(); }}>
    <p className="text-sm text-mute">À la fin prévue d'une visite sans compte rendu, l'assistant appelle de lui-même le téléphone de l'équipe. Aucun numéro du fichier Brévane n'est appelé.</p>
    <Field label="Code de l'équipe"><input className={cn(inputClass, "min-h-12 sm:text-base!")} inputMode="numeric" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
    {error && <Failure message={error} />}
    <Button type="submit" size="touch" busy={busy} disabled={!typed.trim()}><PhoneIncoming className="size-5" aria-hidden />Activer</Button></form></Disclosure></div>;
}
