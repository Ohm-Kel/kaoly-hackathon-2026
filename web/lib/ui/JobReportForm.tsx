"use client";
import { Mic, Sparkles, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Reading } from "../intelligence/dictation";
import type { Item, JobReport, Outcome } from "../types";
import { call } from "./api";
import { Button, cn, Failure, Field, inputClass, Notice } from "./kit";
import { OUTCOME } from "./labels";
import { canListen, listen } from "./voice";
const box = cn(inputClass, "min-h-12 sm:text-base!");
/** Speak or type; the assistant fills the fields; the technician checks and sends. */
export function JobReportForm({ token, items, initial, locked, onSent }: { onSent?: () => void; token: string; items: Item[]; initial: JobReport | null; locked: boolean }) {
  const [text, setText] = useState(initial?.text ?? "");
  const [mic, setMic] = useState<ReturnType<typeof listen> | null>(null);
  const [voice, setVoice] = useState(false);
  const [shown, setShown] = useState(!!initial);
  const [outcome, setOutcome] = useState<Outcome | null>(initial?.outcome ?? null);
  const [minutes, setMinutes] = useState(initial?.minutes?.toString() ?? "");
  const [qty, setQty] = useState<Record<string, number>>(Object.fromEntries((initial?.items ?? []).map((i) => [i.ref, i.qty])));
  const [unlisted, setUnlisted] = useState(initial?.unlisted ?? "");
  const [busy, setBusy] = useState<"read" | "send" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const live = useRef(mic); live.current = mic;
  useEffect(() => { setVoice(canListen()); return () => live.current?.cancel(); }, []);
  const route = `/api/rapport/${token}`, idle = outcome === "client_absent" || outcome === "not_finished";
  const run = async (what: "read" | "send", work: () => Promise<void>) => { setBusy(what); setProblem(null); try { await work(); } catch (e) { setProblem((e as Error).message); if (what === "read") setShown(true); } finally { setBusy(null); } };
  function speak() {
    const before = text ? `${text.trim()} ` : "";
    setProblem(null);
    setMic(listen((t) => setText(before + t), (t, error) => { setMic(null); if (t) setText(before + t); else if (error && error !== "no-speech") { setVoice(false); setProblem("Le micro n'est pas disponible. Écrivez votre compte rendu, c'est pareil."); } }));
  }
  const read = () => run("read", async () => {
    const r = await call<Reading>(route, { do: "read", with: { text } });
    setOutcome(r.outcome); setMinutes(r.minutes?.toString() ?? ""); setQty(Object.fromEntries(r.items.map((i) => [i.ref, i.qty]))); setUnlisted(r.unlisted ?? ""); setShown(true);
  });
  const send = () => run("send", async () => {
    await call(route, { do: "send", with: { outcome, minutes: idle || !minutes ? null : Number(minutes), items: idle ? [] : Object.entries(qty).filter(([, n]) => n > 0).map(([ref, n]) => ({ ref, qty: n })), unlisted: idle ? null : unlisted, text } });
    setSent(true); onSent?.();
  });
  if (sent) return <Notice tone="good" role="status" title="Compte rendu envoyé au bureau">Bonne route !</Notice>;
  if (locked) return <Notice title="Cette visite est terminée">Le bureau a déjà validé un document. Appelez-le pour une correction.</Notice>;
  return <section className="glass grid gap-5 rounded-3xl p-5 sm:p-8" aria-label="Votre compte rendu">
    <Field label="Racontez la visite" hint="Le résultat, le temps passé et ce que vous avez posé."><textarea className={cn(box, "py-2.5")} rows={4} maxLength={2000} placeholder="C'est réparé, une heure dix, j'ai changé…" value={text} onChange={(e) => setText(e.target.value)} /></Field>
    <div className="flex flex-wrap gap-3">{voice && (mic ? <Button size="touch" onClick={() => mic.stop()}><Square className="size-4 fill-current" aria-hidden />J'ai fini de parler</Button> : <Button size="touch" onClick={speak}><Mic className="size-5" aria-hidden />Dicter</Button>)}
      <Button variant={shown ? "secondary" : "primary"} size="touch" busy={busy === "read"} disabled={text.trim().length < 3 || !!mic || busy !== null} onClick={read}><Sparkles className="size-4" aria-hidden />Remplir avec l'assistant</Button>
      {!shown && <Button variant="ghost" size="touch" onClick={() => setShown(true)}>Remplir à la main</Button>}</div>
    {shown && <div className="grid animate-enter gap-5 border-t border-line pt-5"><p className="font-semibold">Vérifiez avant d'envoyer</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Résultat de la visite">{(Object.keys(OUTCOME) as Outcome[]).map((o) => <Button key={o} size="touch" aria-pressed={outcome === o} className={cn("px-2!", outcome === o && "border-accent bg-accent-soft text-accent-ink ring-1 ring-accent hover:bg-accent-soft")} onClick={() => setOutcome(o)}>{OUTCOME[o]}</Button>)}</div>
      {!idle && <><Field label="Temps sur place, en minutes"><input className={box} inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, "").slice(0, 4))} /></Field>
        {items.length > 0 && <div className="grid gap-2"><p className="text-sm font-medium">Fournitures posées</p>{items.map((i) => <label key={i.ref} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-card p-3"><span className="min-w-0 wrap-anywhere">{i.label}</span><input className={cn(box, "w-20!")} type="number" min={0} max={50} aria-label={`Quantité, ${i.label}`} value={qty[i.ref] ?? 0} onChange={(e) => setQty({ ...qty, [i.ref]: Math.max(0, Math.min(50, Math.round(Number(e.target.value)))) })} /></label>)}</div>}
        <Field label="Autre fourniture, absente de la liste" hint="Le bureau la verra, elle n'est pas facturée d'office."><input className={box} maxLength={200} value={unlisted} onChange={(e) => setUnlisted(e.target.value)} /></Field></>}</div>}
    {problem && <Failure message={problem} />}
    {shown && <Button variant="go" size="touch" busy={busy === "send"} disabled={!outcome || (!idle && !minutes) || busy !== null} onClick={send}>Envoyer au bureau</Button>}</section>;
}
