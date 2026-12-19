"use client";
import { useState } from "react";
import type { Draft, Report, Visit } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { euros, OUTCOME } from "@/lib/ui/labels";
import { ReportForm } from "@/lib/ui/ReportForm";
type Doc = { draft: Draft; visit: Visit | null; report: Report | null };
const LEVEL = { green: "Tout est bon", orange: "À regarder", red: "À corriger" };
const STATE = { pending: "À valider", approved: "Validé", rejected: "Refusé" };

export default function Office() {
  const { data, error, reload } = useApi<{ documents: Doc[] }>("/api/documents", 4000);
  const [id, setId] = useState<string | null>(null);
  const [fix, setFix] = useState(false);
  const [price, setPrice] = useState("");
  const [ceo, setCeo] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const docs = [...(data?.documents ?? [])].sort((a, b) => Number(a.draft.status !== "pending") - Number(b.draft.status !== "pending"));
  const doc = docs.find((d) => d.draft.id === id) ?? docs[0];
  const pick = (next: string) => { setId(next); setFix(false); setPrice(""); setCeo(false); setProblem(null); };
  async function decide(decision: "approved" | "rejected") {
    setBusy(true); setProblem(null);
    const amount = Number(price.replace(/\s/g, "").replace(",", "."));
    try {
      await call(`/api/documents/${doc.draft.id}/approve`, { decision, role: ceo ? "ceo" : "office", ...(doc.draft.kind === "quote" && price ? { totalHT: amount } : {}) });
      setId(doc.draft.id); setPrice(""); reload();
    } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  return <main className="page"><h1>Documents à valider</h1>
    <p className="mute">Les prix viennent du barème et du contrat. Rien n'est envoyé sans votre accord.</p>
    {error && <div className="err" role="alert">{error}</div>}
    {data && !docs.length && <div className="card">Aucun document pour l'instant. Ils arrivent ici dès qu'un technicien envoie son compte rendu.</div>}
    {doc && <div className="split"><div className="list">{docs.map(({ draft, visit }) =>
      <button className="card item" key={draft.id} aria-current={draft.id === doc.draft.id} onClick={() => pick(draft.id)}>
        <div className="row between"><b>{draft.kind === "invoice" ? "Facture" : "Devis"}</b><span className={`tag ${draft.status === "pending" ? draft.level : "teal"}`}>{draft.status === "pending" ? LEVEL[draft.level] : STATE[draft.status]}</span></div>
        <div>{visit?.customer.name}</div><div className="mute small">{draft.totalHT === null ? "Prix à saisir" : `${euros(draft.totalHT)} HT`}</div></button>)}</div>
      <div className="card stack">
        <div><h2>{doc.draft.kind === "invoice" ? "Brouillon de facture" : "Brouillon de devis"}, {doc.visit?.customer.name}</h2>
          <div className="mute small">{doc.visit?.equipment?.type} · {doc.visit?.technician.name} · Visite {doc.draft.visitId}</div></div>
        {fix && doc.visit ? <><ReportForm office visit={doc.visit} initial={doc.report} onDone={() => { setFix(false); setProblem(null); reload(); }} /><button className="btn" onClick={() => setFix(false)}>Annuler la correction</button></> : <>
          {doc.report && <div><b>Compte rendu : {OUTCOME[doc.report.outcome].toLowerCase()}</b>{(doc.report.summary || doc.report.observations) && <p className="mute">{doc.report.summary ?? doc.report.observations}</p>}
            {doc.report.transcript.length > 0 && <details><summary>Paroles du technicien</summary>{doc.report.transcript.filter((m) => m.role === "technician").map((m, i) => <p key={i}>« {m.text} »</p>)}</details>}</div>}
          <div className="tablewrap"><table><thead><tr><th>Ligne</th><th className="num">Montant HT</th></tr></thead>
            <tbody>{doc.draft.lines.map((l, i) => <tr key={i}><td>{l.label}<br /><span className="small mute">{l.detail}</span></td><td className="num">{doc.draft.totalHT === null ? "à saisir" : euros(l.amount)}</td></tr>)}</tbody>
            {doc.draft.totalHT !== null && <tfoot><tr><td>Total HT</td><td className="num">{euros(doc.draft.totalHT)}</td></tr></tfoot>}</table></div>
          <ul className="checks">{doc.draft.checks.map((c, i) => <li className="row" key={i} style={{ flexWrap: "nowrap", alignItems: "start" }}><span className={`tag ${c.level}`}>{LEVEL[c.level]}</span><span>{c.text}</span></li>)}</ul>
          {problem && <div className="err" role="alert">{problem}</div>}
          {doc.draft.status === "pending" ? <>
            {doc.draft.kind === "quote" && <><label className="field"><span>Prix du devis, en euros HT</span><input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
              <label className="row"><input type="checkbox" style={{ width: 22, minHeight: 22 }} checked={ceo} onChange={(e) => setCeo(e.target.checked)} /><span>Signature de la présidente (obligatoire au-delà de 20 000 €)</span></label></>}
            <div className="row"><button className="btn main" disabled={busy || (doc.draft.kind === "invoice" ? doc.draft.level === "red" : !price)} onClick={() => decide("approved")}>Valider</button>
              <button className="btn" disabled={busy} onClick={() => setFix(true)}>{doc.draft.level === "red" && doc.draft.kind === "invoice" ? "Corriger pour pouvoir valider" : "Corriger le compte rendu"}</button><button className="btn" disabled={busy} onClick={() => decide("rejected")}>Refuser</button></div></>
          : <div className={`card ${doc.draft.status === "approved" ? "green" : "orange"}`}>{STATE[doc.draft.status]}{doc.draft.decidedAt && ` le ${new Date(doc.draft.decidedAt).toLocaleString("fr-FR")}`}{doc.draft.decidedBy === "ceo" ? ", par la présidente" : doc.draft.decidedBy === "office" ? ", par le bureau" : doc.draft.decidedBy ? `. ${doc.draft.decidedBy}` : ""}</div>}
        </>}</div></div>}
  </main>;
}
