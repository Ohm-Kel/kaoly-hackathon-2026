"use client";
import { ArrowLeft, MapPinCheck, Mic, PencilLine, PhoneIncoming } from "lucide-react";
import { useEffect, useState } from "react";
import type { Item, JobReport } from "../types";
import { useApi } from "./api";
import { CallScreen } from "./CallScreen";
import { JobReportForm } from "./JobReportForm";
import { Button, Notice } from "./kit";
import { PhoneScreen } from "./PhoneScreen";
import { unlockVoice } from "./voice";
const DEMO_WAIT = 2000; // milliseconds: in this demonstration, the hours on site pass at once
/** The technician of a company: arrive, be called, tell the visit. The same screens as Brévane's, with the company's own prices. */
export function JobCall({ token, items, initial, locked, onSent }: { token: string; items: Item[]; initial: JobReport | null; locked: boolean; onSent?: () => void }) {
  const route = `/api/rapport/${token}`, line = useApi<{ open: boolean }>(route).data;
  const [mode, setMode] = useState<"soon" | "phone" | "call" | "form" | null>(null), [auto, setAuto] = useState(false), [sent, setSent] = useState(false);
  useEffect(() => {
    if (mode !== "soon" || !line) return;
    const t = setTimeout(() => { setAuto(true); setMode(line.open ? "phone" : "call"); }, DEMO_WAIT);
    return () => clearTimeout(t);
  }, [mode, line]);
  const done = () => { setSent(true); setMode(null); onSent?.(); };
  if (sent) return <Notice tone="good" role="status" title="Compte rendu envoyé au bureau">Bonne route !</Notice>;
  if (locked) return <Notice title="Cette visite est terminée">Le bureau a déjà validé un document. Appelez-le pour une correction.</Notice>;
  const visit = { id: token, equipment: null, expectedPart: null }, link = { route, items };
  if (mode === null) return <div className="grid gap-3">
    {initial && <Notice tone="good" title="Compte rendu déjà envoyé">Vous pouvez encore le refaire, tant que le bureau n'a rien validé.</Notice>}
    <Button variant="go" size="touch" className="min-h-20 rounded-full! text-xl" onClick={() => { unlockVoice(); setMode("soon"); }}><MapPinCheck className="size-5" aria-hidden />Je suis arrivé(e)</Button>
    <p className="text-center text-sm text-mute">L'assistant laisse passer la visite, puis t'appelle.</p>
    <Button size="touch" className="min-h-14 rounded-full! text-lg" onClick={() => { unlockVoice(); setMode("call"); }}><Mic className="size-5" aria-hidden />J'ai fini, je raconte</Button>
    <Button size="touch" onClick={() => setMode("form")}><PencilLine className="size-5" aria-hidden />Remplir à la main</Button>
    {line?.open && <Button variant="ghost" size="touch" onClick={() => { setAuto(true); setMode("phone"); }}><PhoneIncoming className="size-5" aria-hidden />Recevoir l'appel au téléphone</Button>}</div>;
  return <div className="grid gap-5"><div><Button variant="ghost" className="-ml-3" onClick={() => setMode(null)}><ArrowLeft className="size-5" aria-hidden />{mode === "soon" ? "Annuler" : "Retour"}</Button></div>
    {mode === "soon" && <Notice tone="good" role="status" icon={MapPinCheck} title="Arrivée notée">Démonstration : appel dans 2 secondes…</Notice>}
    {mode === "phone" && <PhoneScreen visit={visit} link={route} free autoCode={auto ? "" : null} onScreen={() => setMode("call")} onDone={done} />}
    {mode === "call" && <CallScreen visit={visit} link={link} onDone={done} onForm={() => setMode("form")} />}
    {mode === "form" && <JobReportForm token={token} items={items} initial={initial} locked={locked} onSent={onSent} />}</div>;
}
