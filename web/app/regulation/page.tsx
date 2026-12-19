"use client";
import { useEffect, useState } from "react";
import type { InterventionPacket, Visit, VisitStatus } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { day, PRIORITY, STATUS, TYPE } from "@/lib/ui/labels";

const OPEN: VisitStatus[] = ["scheduled", "needs_review", "ready", "awaiting_part", "cancelled"];
const tone = (s: VisitStatus) => s === "awaiting_part" || s === "needs_review" ? "orange" : s === "cancelled" ? "red" : ["completed", "ready", "report_submitted"].includes(s) ? "green" : "";
const short = (d: string) => new Date(`${d}T12:00`).toLocaleDateString("fr-FR");

export default function Dispatch() {
  const packets = useApi<{ interventions: InterventionPacket[] } | InterventionPacket[]>("/api/interventions");
  const live = useApi<{ visits: Visit[] }>("/api/visits", 8000); // small and frequent: only the status changes
  const [branch, setBranch] = useState("");
  const [date, setDate] = useState("2026-12-01");
  const [onlyDoubt, setOnlyDoubt] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const status = new Map((live.data?.visits ?? []).map((v) => [v.id, v.status]));
  const all = (Array.isArray(packets.data) ? packets.data : packets.data?.interventions ?? []).map((v) => ({ ...v, status: status.get(v.id) ?? v.status }));
  const ready = all.length > 0;
  useEffect(() => { // link from Lundi: /regulation?visite=PLAN-…
    const id = new URLSearchParams(location.search).get("visite"), v = id && all.find((x) => x.id === id);
    if (v) { setDate(v.date); setOpen(v.id); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const dates = [...new Set(all.map((v) => v.date))].sort();
  const doubt = (v: InterventionPacket) => v.preflight.necessity.status === "to_check";
  const scope = all.filter((v) => v.date === date && (!branch || v.branch === branch));
  const rows = scope.filter((v) => !onlyDoubt || doubt(v)).sort((a, b) => Number(doubt(b)) - Number(doubt(a)) || a.slot.localeCompare(b.slot) || a.id.localeCompare(b.id));
  const visit = rows.find((v) => v.id === open) ?? rows[0];
  const doubts = scope.filter(doubt).length;

  async function decide(decision: "go" | "call" | "cancel" | "reopen") {
    setBusy(true); setProblem(null);
    try { await call(`/api/interventions/${visit.id}/decision`, { decision }); setOpen(visit.id); live.reload(); }
    catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  const error = packets.error ?? live.error;
  return <main className="page"><h1>Ce trajet est-il utile ?</h1>
    <p className="mute">Chaque visite prévue est comparée à l'historique de Brévane. Données exportées le 1er décembre 2026.</p>
    {error && <div className="err" role="alert">{error}</div>}
    {!ready && !error && <p role="status">Chargement des visites</p>}
    {ready && <>
      <div className="row" style={{ marginBottom: "1rem" }}>
        <select aria-label="Jour" style={{ width: "auto" }} value={date} onChange={(e) => { setDate(e.target.value); setOpen(null); }}>{dates.map((d) => <option key={d} value={d}>{day(d)}</option>)}</select>
        <select aria-label="Agence" style={{ width: "auto" }} value={branch} onChange={(e) => { setBranch(e.target.value); setOpen(null); }}><option value="">Paris et Lyon</option><option>Paris</option><option>Lyon</option></select>
        <button className="btn" aria-pressed={onlyDoubt} onClick={() => { setOnlyDoubt(!onlyDoubt); setOpen(null); }}>{doubts} à vérifier sur {scope.length} visites</button></div>
      {!rows.length && <div className="card">Aucune visite à afficher avec ces choix.</div>}
      {visit && <div className={`split pane ${open ? "opened" : ""}`}>
        <div className="list scroll">{rows.map((v) => <button className="card item" key={v.id} aria-current={v.id === visit.id} onClick={() => { setOpen(v.id); setProblem(null); }}>
          <div className="row between"><b>{v.slot.replace("-", " à ")}</b>{doubt(v) ? <span className="tag orange">À vérifier</span> : <span className="tag">{TYPE[v.type]}</span>}</div>
          <div>{v.customer.name}</div><div className="mute small">{v.branch} · {v.technician.name}</div>
          {v.status !== "scheduled" && <span className={`tag ${tone(v.status)}`}>{v.status === "needs_review" ? "Client à appeler" : STATUS[v.status]}</span>}</button>)}</div>
        <Detail key={visit.id} visit={visit} busy={busy} problem={problem} decide={decide} back={() => setOpen(null)} />
      </div>}</>}
  </main>;
}

function Detail({ visit, busy, problem, decide, back }: { visit: InterventionPacket; busy: boolean; problem: string | null; decide: (d: "go" | "call" | "cancel" | "reopen") => void; back: () => void }) {
  const { necessity, parts, concerns } = visit.preflight;
  const doubt = necessity.status === "to_check";
  const named = parts.reduce((text, p) => text.replace(`pièce ${p.ref}`, `pièce « ${p.label.trim()} »`).replace(`Pièce ${p.ref}`, `Pièce « ${p.label.trim()} »`), necessity.reason);
  const proof = visit.history.filter((h) => necessity.evidence.includes(h.sourceId));
  const rest = visit.history.filter((h) => !proof.includes(h));
  const line = (h: InterventionPacket["history"][number]) => <li key={h.sourceId}><b>{short(h.date)}</b> {h.note ?? "Sans note"}<br /><span className="small mute">Bon {h.sourceId}</span></li>;
  return <div className="card stack detail">
    <button className="btn back" onClick={back}>Retour à la liste</button>
    <div><h2>{visit.customer.name}</h2><div className="mute">{visit.customer.address}</div>
      <div className="mute small">{day(visit.date)}, {visit.slot.replace("-", " à ")} · {visit.technician.name} · {TYPE[visit.type]} · {PRIORITY[visit.priority]}</div></div>
    <div>{visit.equipment ? `${visit.equipment.type}, ${visit.equipment.brand}` : "Appareil à préciser"}{visit.problem && <><br /><span className="mute">« {visit.problem} »</span></>}</div>
    <div className={`card ${doubt ? "orange" : "green"}`}><b>{doubt ? "Cette visite a peut-être déjà été faite" : "Visite utile"}</b><br />{named}</div>
    {proof.length > 0 && <div><h2>La preuve dans l'historique</h2><ul className="hist">{proof.map(line)}</ul></div>}
    {parts.length > 0 && <div><h2>Pièces à prévoir</h2><ul className="hist">{parts.map((p) => <li key={p.ref}><b>{p.label}</b> <span className="small mute">({p.ref})</span><br /><span className="mute">{p.reason}</span><br />
      {p.stock.length ? `En stock : ${p.stock.map((s) => `${s.place} (${s.qty})`).join(", ")}` : "Pas trouvée dans le stock enregistré"}</li>)}</ul><p className="small mute" style={{ margin: 0 }}>Stock enregistré au 1er décembre, à confirmer sur place.</p></div>}
    {concerns.length > 0 && <div><h2>À traiter pendant la même visite</h2><ul className="hist">{concerns.map((c) => <li key={c.sourceId + c.text}>{c.text}<br /><span className="small mute">Noté le {short(c.date)}, {c.sourceId}</span></li>)}</ul><p className="small mute" style={{ margin: 0 }}>Le technicien le voit sur sa fiche. Tout travail en plus demande l'accord du client.</p></div>}
    {problem && <div className="err" role="alert">{problem}</div>}
    {OPEN.includes(visit.status) ? visit.status === "ready" || visit.status === "cancelled" ? <>
        <div className={`card ${visit.status === "ready" ? "green" : "red"}`} role="status">{visit.status === "ready" ? "Départ validé par la régulation." : "Visite annulée par la régulation."}</div>
        <button className="btn" disabled={busy} onClick={() => decide("reopen")}>Revenir sur cette décision</button></>
      : <>{visit.status === "needs_review" && <div className="card orange" role="status">Client à appeler avant le départ. Son numéro est dans votre logiciel, aucun appel n'est passé d'ici.</div>}
        <div className="row">{doubt && visit.status !== "needs_review" && <button className="btn main" disabled={busy} onClick={() => decide("call")}>Appeler le client d'abord</button>}
          <button className={`btn ${doubt ? "" : "main"}`} disabled={busy} onClick={() => decide("go")}>Valider le départ</button>
          <button className="btn" disabled={busy} onClick={() => decide("cancel")}>Annuler la visite</button></div></>
      : <div className="card" role="status">{STATUS[visit.status]}</div>}
    {rest.length > 0 && <details><summary>Tout l'historique ({rest.length})</summary><ul className="hist">{rest.map(line)}</ul></details>}
  </div>;
}
