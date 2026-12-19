"use client";
import { useState } from "react";
import type { Visit } from "@/lib/types";
import { useApi } from "@/lib/ui/api";
import { day, PRIORITY, STATUS, TYPE } from "@/lib/ui/labels";
export default function Dispatch() {
  const { data, error } = useApi<{ snapshotDate: string; visits: Visit[] }>("/api/visits", 8000);
  const [branch, setBranch] = useState("");
  const [date, setDate] = useState("2026-12-01");
  const dates = [...new Set((data?.visits ?? []).map((v) => v.date))].sort();
  const rows = (data?.visits ?? []).filter((v) => v.date === date && (!branch || v.branch === branch)).sort((a, b) => a.slot.localeCompare(b.slot) || a.priority.localeCompare(b.priority));
  return <main className="page"><h1>Visites prévues</h1><p className="mute">Données exportées le 1er décembre 2026.</p>
    {error && <div className="err" role="alert">{error}</div>}
    <div className="row" style={{ marginBottom: "1rem" }}>
      <select aria-label="Jour" style={{ width: "auto" }} value={date} onChange={(e) => setDate(e.target.value)}>{(dates.length ? dates : [date]).map((d) => <option key={d} value={d}>{day(d)}</option>)}</select>
      <select aria-label="Agence" style={{ width: "auto" }} value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">Paris et Lyon</option><option>Paris</option><option>Lyon</option></select><span className="mute">{rows.length} visites</span></div>
    <div className="card tablewrap"><table><thead><tr><th>Créneau</th><th>Client</th><th>Appareil</th><th>Type</th><th>Technicien</th><th>État</th></tr></thead><tbody>{rows.map((v) =>
      <tr key={v.id}><td style={{ whiteSpace: "nowrap" }}>{v.slot.replace("-", " à ")}</td><td>{v.customer.name}<br /><span className="small mute">{v.branch} · {v.id}</span></td><td>{v.equipment?.type}<br /><span className="small mute">{v.expectedPart ? `Pièce prévue : ${v.expectedPart}` : v.equipment?.brand}</span></td>
        <td>{TYPE[v.type]}<br /><span className={`tag ${v.priority === "P1" ? "red" : ""}`}>{PRIORITY[v.priority]}</span></td><td>{v.technician.name}</td><td><span className={`tag ${v.status === "awaiting_part" ? "orange" : ["completed", "ready", "report_submitted"].includes(v.status) ? "green" : ""}`}>{STATUS[v.status]}</span></td></tr>)}</tbody></table></div></main>;
}
