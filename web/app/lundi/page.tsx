"use client";
import { ArrowDown, ArrowRight, Banknote, CalendarX2, Check, Clock, FileCheck2, PackageSearch, Receipt, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { call, useApi } from "@/lib/ui/api";
import { Badge, Button, buttonClass, cardClass, cn, Disclosure, Failure, Loading, Page } from "@/lib/ui/kit";
import { euros } from "@/lib/ui/labels";
import type { getLundi } from "@/lib/intelligence/lundi";
type Data = Awaited<ReturnType<typeof getLundi>>;
type Rec = Data["recommendations"][number];
/** What kind of matter each recommendation is. The figures always come from the service. */
const KIND: Record<string, { name: string; unit: string; Icon: LucideIcon }> = {
  "REC-visites-a-verifier": { name: "Visites à revoir", unit: "retours semblent déjà faits", Icon: CalendarX2 },
  "REC-pieces-en-stock": { name: "Capacité des équipes", unit: "visites attendent une pièce notée en stock", Icon: PackageSearch },
  "REC-factures-a-faire": { name: "Facturation possible", unit: "dépannages sans facture retrouvée", Icon: Receipt },
  "REC-relances": { name: "Trésorerie à encaisser", unit: "factures en retard sans relance", Icon: Banknote },
  "REC-points-ouverts": { name: "Points ouverts", unit: "visites avec un point à traiter sur place", Icon: Wrench },
};
const kind = (r: Rec) => KIND[r.id] ?? { name: r.owner, unit: r.title, Icon: FileCheck2 };

export default function Lundi() {
  const { data, error, reload } = useApi<Data>("/api/lundi", 10000);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function decide(id: string, decision: "approved" | "rejected") {
    setBusy(true); setProblem(null);
    try { await call(`/api/recommendations/${id}`, { decision }); reload(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  const docs = data?.pendingDocuments;
  const decided = data?.recommendations.filter((r) => r.status !== "pending").length ?? 0;
  return <Page width="max-w-6xl" title="À décider cette semaine" intro={data ? `Calculé sur les données de Brévane au ${new Date(`${data.snapshotDate}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ")}. Chaque point cite ses sources.` : "Chaque point cite ses sources."}>
    {(error || problem) && <Failure message={(problem ?? error)!} retry={reload} />}
    {!data && !error && <Loading label="Chargement des décisions" />}
    {data && docs && <>
      <section aria-label="Chiffres de la semaine" className="grid gap-2"><ul className={cn(cardClass, "grid grid-cols-2 overflow-hidden lg:grid-cols-5")}>{data.recommendations.map((r) => { const { name, unit, Icon } = kind(r); return <li key={r.id} className="-mb-px -ml-px border-b border-l border-line last:col-span-2 lg:last:col-span-1">
        <a href={`#${r.id}`} className="group grid h-full grid-cols-[1fr_auto] content-start gap-x-3 gap-y-1 p-4 transition-colors hover:bg-hover focus-visible:-outline-offset-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-mute"><Icon className="size-4 text-teal-strong" aria-hidden />{name}</span><ArrowDown className="size-3.5 text-mute opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
          <span className="col-span-2 text-2xl font-semibold tracking-tight tabular-nums">{r.count.toLocaleString("fr-FR")}</span><span className="col-span-2 text-xs text-mute">{unit}</span></a></li>; })}</ul>
        <p className="text-xs text-mute">Ces chiffres mesurent des choses différentes. Ils ne s'additionnent pas.</p></section>
      <div className={cn(cardClass, "flex flex-wrap items-center gap-3 p-4")}><FileCheck2 className="size-5 shrink-0 text-teal-strong" aria-hidden /><p className="min-w-0 flex-1 basis-52 font-medium">{docs.count ? `${docs.count} document${docs.count > 1 ? "s" : ""} à valider au bureau` : "Aucun document en attente au bureau"}{docs.count > 0 && <span className="font-normal text-mute">, {euros(docs.totalHT)} HT</span>}</p>
        <Link className={buttonClass()} href="/bureau">Ouvrir les documents<ArrowRight className="size-4" aria-hidden /></Link></div>
      <section className="grid gap-3" aria-labelledby="actions"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="actions" className="text-base font-semibold">Actions proposées</h2><p className="text-sm text-mute">{decided} sur {data.recommendations.length} décidées</p></div>
        <ol className={cn(cardClass, "divide-y divide-line")}>{data.recommendations.map((r, i) => <li key={r.id} id={r.id} className="scroll-mt-20 p-4 target:bg-teal-soft/40 sm:p-6 lg:scroll-mt-4"><article aria-labelledby={`${r.id}-t`} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-8">
          <div className="flex min-w-0 gap-4"><span className="hidden size-7 shrink-0 place-items-center rounded-full border border-line text-sm font-medium text-mute tabular-nums sm:grid" aria-hidden>{i + 1}</span>
            <div className="grid min-w-0 gap-2"><div><p className="text-xs font-medium text-teal-strong">{kind(r).name}</p><h3 id={`${r.id}-t`} className="text-base leading-snug font-semibold">{r.title}</h3></div>
              <p className="text-sm text-mute">{r.why}</p><p className="text-sm"><b className="font-semibold">{r.owner} : </b>{r.action}</p>
              <Disclosure label={r.evidence.length > 1 ? `Voir les ${r.evidence.length} premiers dossiers` : "Voir le dossier"}><ul className="divide-y divide-line rounded-lg border border-line text-sm">{r.evidence.map((e) => <li key={e.sourceIds.join()} className="px-3 py-2.5 wrap-anywhere">{e.sourceIds[0].startsWith("PLAN-") ? <Link className="font-medium text-teal-deep underline underline-offset-2" href={`/regulation?visite=${e.sourceIds[0]}`}>{e.text}</Link> : e.text}<span className="block text-xs text-mute">{e.sourceIds.join(", ")}</span></li>)}</ul></Disclosure>
              <p className="text-xs text-mute">{r.caution}</p></div></div>
          <div className="grid content-start gap-3 sm:pl-11 lg:pl-0">{r.amount && <p><span className="block text-xl font-semibold tabular-nums">{euros(r.amount.value)}</span><span className="text-xs text-mute">{r.amount.label}</span></p>}
            {r.status === "pending" ? <><Badge tone="neutral" icon={Clock}>Proposé, à décider</Badge><div className="flex flex-wrap gap-2 lg:grid"><Button variant="primary" disabled={busy} onClick={() => decide(r.id, "approved")}>À faire cette semaine</Button><Button disabled={busy} onClick={() => decide(r.id, "rejected")}>Pas maintenant</Button></div></>
              : <><Badge tone={r.status === "approved" ? "good" : "neutral"} icon={r.status === "approved" ? Check : Clock}>{r.status === "approved" ? "Décidé : à faire cette semaine" : "Reporté"}</Badge><div><Button disabled={busy} onClick={() => decide(r.id, r.status === "approved" ? "rejected" : "approved")}>{r.status === "approved" ? "Reporter" : "Finalement, à faire"}</Button></div></>}</div>
        </article></li>)}</ol></section></>}
  </Page>;
}
