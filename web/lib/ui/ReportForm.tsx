"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Draft, Outcome, Report, ReportPart, Visit } from "../types";
import { call, useApi } from "./api";
import { Button, cn, Failure, Field, inputClass, Notice } from "./kit";
import { OUTCOME, UNSURE } from "./labels";

export function ReportForm({ visit, initial, office = false, onDone }: { visit: Visit; office?: boolean; initial?: Report | null; onDone: (r: { report: Report; drafts: Draft[] }) => void }) {
  const { data } = useApi<{ parts: { ref: string; label: string }[] }>("/api/catalogue");
  const [outcome, setOutcome] = useState<Outcome | null>(initial?.outcome ?? null);
  const [minutes, setMinutes] = useState(initial?.minutes?.toString() ?? "");
  const [parts, setParts] = useState<ReportPart[]>(initial?.parts ?? []);
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState(initial?.observations ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const toCheck = office && (initial?.summary?.startsWith(UNSURE) || (initial?.parts ?? []).some((p) => !p.certain));
  const label = (ref: string) => data?.parts.find((p) => p.ref === ref)?.label ?? ref;
  const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const words = plain(search).split(/\s+/).filter(Boolean);
  const found = words.length ? (data?.parts ?? []).filter((p) => words.every((w) => plain(`${p.label} ${p.ref}`).includes(w))).slice(0, 6) : [];
  const worked = outcome !== null && outcome !== "client_absent" && outcome !== "not_finished";
  const addPart = (ref: string) => { if (!parts.some((p) => p.ref === ref)) setParts([...parts, { ref, qty: 1, certain: true }]); setSearch(""); };

  async function send() {
    setBusy(true); setError(null);
    try {
      onDone(await call("/api/reports", {
        visitId: visit.id, source: initial?.source ?? "form", outcome, minutes: worked && minutes ? Number(minutes) : null,
        parts: worked ? parts : [], observations: notes.trim() || null, summary: initial?.summary ?? null, transcript: initial?.transcript ?? [],
        ...(toCheck && checked ? { partsChecked: true } : {}),
      }));
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const box = cn(inputClass, "min-h-12 sm:text-base!");
  return <div className="grid gap-5">
    <div className="grid gap-2"><p className="text-sm font-medium" id="outcome">Résultat de la visite</p><div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="outcome">{(Object.keys(OUTCOME) as Outcome[]).map((o) =>
      <Button size="touch" key={o} aria-pressed={outcome === o} className={cn("px-2!", outcome === o && "border-accent bg-accent-soft text-accent-ink ring-1 ring-accent hover:bg-accent-soft")} onClick={() => setOutcome(o)}>{OUTCOME[o]}</Button>)}</div></div>
    {worked && <>
      <Field label="Temps sur place, en minutes"><input className={box} inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, "").slice(0, 4))} /></Field>
      <div className="grid gap-2"><p className="text-sm font-medium">Pièces posées</p>
        {visit.expectedPart && !parts.some((p) => p.ref === visit.expectedPart) && <Button size="touch" className="justify-start text-left" onClick={() => addPart(visit.expectedPart!)}><Plus className="size-5 shrink-0 text-accent" aria-hidden /><span className="py-2">Ajouter la pièce prévue : {label(visit.expectedPart)}</span></Button>}
        {parts.map((p) => <div className="flex items-center gap-2 rounded-xl border border-line bg-card p-3" key={p.ref}><span className="min-w-0 flex-1 wrap-anywhere">{label(p.ref)}<span className="block text-xs text-mute">{p.ref}</span></span>
          <input className={cn(box, "w-20!")} aria-label={`Quantité, ${label(p.ref)}`} type="number" min={p.ref.startsWith("FLUID-") ? 0.1 : 1} step={p.ref.startsWith("FLUID-") ? 0.1 : 1} value={p.qty} onChange={(e) => setParts(parts.map((x) => x.ref === p.ref ? { ...x, qty: Number(e.target.value) } : x))} />
          <Button variant="ghost" className="size-12 px-0!" aria-label={`Retirer ${label(p.ref)}`} onClick={() => setParts(parts.filter((x) => x.ref !== p.ref))}><Trash2 className="size-5" aria-hidden /></Button></div>)}
        <input className={box} aria-label="Chercher une pièce" placeholder="Chercher : ventilateur, joint, pompe…" value={search} onChange={(e) => setSearch(e.target.value)} />
        {found.map((p) => <Button size="touch" className="justify-start text-left" key={p.ref} onClick={() => addPart(p.ref)}><Plus className="size-5 shrink-0 text-accent" aria-hidden /><span className="min-w-0 py-2">{p.label}<span className="block text-sm font-normal text-mute">{p.ref}</span></span></Button>)}
        {words.length > 0 && data && !found.length && <p className="text-sm text-mute">Aucune pièce trouvée. Essayez un autre mot.</p>}
      </div></>}
    {outcome && <Field label="Remarques"><textarea className={cn(box, "py-2.5")} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>}
    {toCheck && <Notice tone="warn" title="Une pièce a été citée sans référence exacte"><p>{initial?.summary?.replace(UNSURE, "")}</p><p>Ajoutez-la ci-dessus si elle doit être facturée.</p>
      <label className="mt-2 flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" className="size-5 shrink-0 accent-accent" checked={checked} onChange={(e) => setChecked(e.target.checked)} />J'ai vérifié les pièces posées</label></Notice>}
    {error && <Failure message={error} />}
    <Button variant="primary" size="touch" busy={busy} disabled={!outcome || (toCheck && !checked)} onClick={send}>{busy ? "Envoi…" : office ? "Enregistrer la correction" : "Envoyer le compte rendu"}</Button>
  </div>;
}
