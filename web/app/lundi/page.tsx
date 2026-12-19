"use client";
import Link from "next/link";
import { useState } from "react";
import { call, useApi } from "@/lib/ui/api";
import { euros } from "@/lib/ui/labels";
import type { getLundi } from "@/lib/intelligence/lundi";
type Data = Awaited<ReturnType<typeof getLundi>>;
export default function Lundi() {
  const { data, error, reload } = useApi<Data>("/api/lundi", 10000);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function decide(id: string, decision: "approved" | "rejected") {
    setBusy(true); setProblem(null);
    try { await call(`/api/recommendations/${id}`, { decision }); reload(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  const docs = data?.pendingDocuments;
  return <main className="page"><h1>À décider cette semaine</h1>
    <p className="mute">Calculé sur les données de Brévane au 1er décembre 2026. Chaque point cite ses sources.</p>
    {(error || problem) && <div className="err" role="alert">{problem ?? error}</div>}
    {!data && !error && <p role="status">Chargement des décisions</p>}
    {data && <div className="stack">
      <div className="card row between"><div><h2 style={{ margin: 0 }}>{docs!.count ? `${docs!.count} document${docs!.count > 1 ? "s" : ""} à valider au bureau` : "Aucun document en attente au bureau"}</h2>{docs!.count > 0 && <span className="mute">{euros(docs!.totalHT)} HT</span>}</div><Link className="btn" href="/bureau">Ouvrir le bureau</Link></div>
      {data.recommendations.map((r) => <section className="card stack" key={r.id} aria-label={r.title}>
        <div className="row between" style={{ alignItems: "start" }}><h2 style={{ margin: 0, flex: "1 1 260px" }}>{r.title}</h2>{r.amount && <div style={{ textAlign: "right" }}><b className="big">{euros(r.amount.value)}</b><br /><span className="small mute">{r.amount.label}</span></div>}</div>
        <p style={{ margin: 0 }}>{r.why}</p>
        <div><b>{r.owner} : </b>{r.action}</div>
        <details><summary>Voir les {r.evidence.length} premiers dossiers</summary><ul className="hist">{r.evidence.map((e) => <li key={e.sourceIds.join()}>{e.sourceIds[0].startsWith("PLAN-") ? <Link href={`/regulation?visite=${e.sourceIds[0]}`}>{e.text}</Link> : e.text}<br /><span className="small mute" style={{ overflowWrap: "anywhere" }}>{e.sourceIds.join(", ")}</span></li>)}</ul></details>
        <p className="small mute" style={{ margin: 0 }}>{r.caution}</p>
        {r.status === "pending" ? <div className="row"><button className="btn main" disabled={busy} onClick={() => decide(r.id, "approved")}>À faire cette semaine</button><button className="btn" disabled={busy} onClick={() => decide(r.id, "rejected")}>Pas maintenant</button></div>
          : <div className="row between"><span className={`tag ${r.status === "approved" ? "green" : ""}`}>{r.status === "approved" ? "Décidé : à faire cette semaine" : "Reporté"}</span><button className="btn" disabled={busy} onClick={() => decide(r.id, r.status === "approved" ? "rejected" : "approved")}>{r.status === "approved" ? "Reporter" : "Finalement, à faire"}</button></div>}
      </section>)}</div>}
  </main>;
}
