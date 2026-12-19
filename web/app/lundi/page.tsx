"use client";
import Link from "next/link";
import type { Draft, Visit } from "@/lib/types";
import { useApi } from "@/lib/ui/api";
import { euros } from "@/lib/ui/labels";
export default function Lundi() {
  const { data, error } = useApi<{ documents: { draft: Draft; visit: Visit | null }[] }>("/api/documents", 8000);
  const pending = (data?.documents ?? []).filter((d) => d.draft.status === "pending");
  const total = pending.reduce((s, d) => s + (d.draft.totalHT ?? 0), 0);
  return <main className="page"><h1>À décider cette semaine</h1>
    {error && <div className="err" role="alert">{error}</div>}
    {data && <div className="card stack"><h2>{pending.length ? `${pending.length} document${pending.length > 1 ? "s" : ""} à valider au bureau` : "Aucun document en attente au bureau"}</h2>
      {pending.length > 0 && <p>{euros(total)} HT attendent une validation.</p>}<Link className="btn" style={{ justifySelf: "start" }} href="/bureau">Ouvrir les documents</Link></div>}</main>;
}
