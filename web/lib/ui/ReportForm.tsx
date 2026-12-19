"use client";
import { useState } from "react";
import type { Draft, Outcome, Report, ReportPart, Visit } from "../types";
import { call, useApi } from "./api";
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
  return <div className="stack">
    <div className="choices" role="group" aria-label="Résultat">{(Object.keys(OUTCOME) as Outcome[]).map((o) =>
      <button type="button" className="btn" key={o} aria-pressed={outcome === o} onClick={() => setOutcome(o)}>{OUTCOME[o]}</button>)}</div>
    {worked && <>
      <label className="field"><span>Temps sur place, en minutes</span><input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, "").slice(0, 4))} /></label>
      <div className="field"><span>Pièces posées</span>
        {visit.expectedPart && !parts.some((p) => p.ref === visit.expectedPart) && <button type="button" className="btn" onClick={() => addPart(visit.expectedPart!)}>Ajouter la pièce prévue : {label(visit.expectedPart)}</button>}
        {parts.map((p) => <div className="row between card" key={p.ref}><span style={{ flex: "1 1 160px" }}>{label(p.ref)}<br /><span className="small mute">{p.ref}</span></span>
          <input aria-label={`Quantité, ${label(p.ref)}`} style={{ width: 84 }} type="number" min={0.1} step={p.ref.startsWith("FLUID-") ? 0.1 : 1} value={p.qty} onChange={(e) => setParts(parts.map((x) => x.ref === p.ref ? { ...x, qty: Number(e.target.value) } : x))} />
          <button type="button" className="btn" onClick={() => setParts(parts.filter((x) => x.ref !== p.ref))}>Retirer</button></div>)}
        <input aria-label="Chercher une pièce" placeholder="Chercher : ventilateur, joint, pompe…" value={search} onChange={(e) => setSearch(e.target.value)} />
        {found.map((p) => <button type="button" className="btn" key={p.ref} onClick={() => addPart(p.ref)}>{p.label} ({p.ref})</button>)}
        {words.length > 0 && data && !found.length && <span className="small mute">Aucune pièce trouvée. Essayez un autre mot.</span>}
      </div></>}
    {outcome && <label className="field"><span>Remarques</span><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>}
    {toCheck && <div className="card orange stack"><b>Une pièce a été citée sans référence exacte</b><span>{initial?.summary?.replace(UNSURE, "")}</span><span>Ajoutez-la ci-dessus si elle doit être facturée.</span>
      <label className="row" style={{ flexWrap: "nowrap" }}><input type="checkbox" style={{ width: 22, minHeight: 22 }} checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>J'ai vérifié les pièces posées</span></label></div>}
    {error && <div className="err" role="alert">{error}</div>}
    <button type="button" className="btn main big" disabled={!outcome || busy || (toCheck && !checked)} onClick={send}>{busy ? "Envoi…" : office ? "Enregistrer la correction" : "Envoyer le compte rendu"}</button>
  </div>;
}
