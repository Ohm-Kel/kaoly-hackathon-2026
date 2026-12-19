"use client";
import { ArrowDown, ArrowRight, Banknote, CalendarCheck, CalendarX2, Check, Clock, FileCheck2, PackageSearch, Receipt, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { call, useApi } from "@/lib/ui/api";
import { Badge, Button, buttonClass, cardClass, cn, Disclosure, Failure, IconTile, Loading, Page, type Tone } from "@/lib/ui/kit";
import { euros } from "@/lib/ui/labels";
import type { getLundi } from "@/lib/intelligence/lundi";
type Data = Awaited<ReturnType<typeof getLundi>>;
type Rec = Data["recommendations"][number];
/** Coloured surface of each figure, one colour per subject. */
const SURFACE: Record<Tone, string> = { neutral: "bg-card", brand: "bg-primary-soft", violet: "bg-violet-soft", good: "bg-good-soft", warn: "bg-warn-soft", bad: "bg-bad-soft" };
/** What kind of matter each recommendation is. The figures always come from the service. */
const KIND: Record<string, { name: string; unit: string; Icon: LucideIcon; tone: Tone }> = {
  "REC-visites-a-verifier": { name: "Visites à revoir", unit: "retours semblent déjà faits", Icon: CalendarX2, tone: "warn" },
  "REC-pieces-en-stock": { name: "Capacité des équipes", unit: "visites attendent une pièce notée en stock", Icon: PackageSearch, tone: "brand" },
  "REC-factures-a-faire": { name: "Facturation possible", unit: "dépannages sans facture retrouvée", Icon: Receipt, tone: "good" },
  "REC-relances": { name: "Trésorerie à encaisser", unit: "factures en retard sans relance", Icon: Banknote, tone: "violet" },
  "REC-points-ouverts": { name: "Points ouverts", unit: "visites avec un point à traiter sur place", Icon: Wrench, tone: "neutral" },
};
const kind = (r: Rec) => KIND[r.id] ?? { name: r.owner, unit: r.title, Icon: FileCheck2, tone: "neutral" as Tone };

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
  return <Page icon={CalendarCheck} tone="warn" width="max-w-6xl" title="À décider cette semaine" intro={data ? `Calculé sur les données de Brévane au ${new Date(`${data.snapshotDate}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ")}. Chaque point cite ses sources.` : "Chaque point cite ses sources."}>
    {(error || problem) && <Failure message={(problem ?? error)!} retry={reload} />}
    {!data && !error && <Loading label="Chargement des décisions" />}
    {data && docs && <>
      <section aria-label="Chiffres de la semaine" className="grid gap-2"><ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">{data.recommendations.map((r) => { const { name, unit, Icon, tone } = kind(r); return <li key={r.id} className="last:col-span-2 lg:last:col-span-1">
        <a href={`#${r.id}`} className={cn("tint group grid h-full content-start gap-1 rounded-2xl border border-line p-4 transition hover:-translate-y-0.5 hover:shadow-lift motion-reduce:hover:translate-y-0", SURFACE[tone])}>
          <span className="flex items-start justify-between"><IconTile icon={Icon} tone={tone} className={cn(tone !== "neutral" && "bg-card!")} /><ArrowDown className="size-4 text-mute opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden /></span>
          <span className="mt-2 text-sm font-medium">{name}</span><span className="text-3xl leading-none font-semibold tracking-[-0.03em] tabular-nums">{r.count.toLocaleString("fr-FR")}</span><span className="mt-1 text-xs text-mute">{unit}</span></a></li>; })}</ul>
        <p className="text-xs text-mute">Ces chiffres mesurent des choses différentes. Ils ne s'additionnent pas.</p></section>
      <div className={cn(cardClass, "flex flex-wrap items-center gap-3 p-4")}><IconTile icon={FileCheck2} tone="good" /><p className="min-w-0 flex-1 basis-52 font-medium">{docs.count ? `${docs.count} document${docs.count > 1 ? "s" : ""} à valider au bureau` : "Aucun document en attente au bureau"}{docs.count > 0 && <span className="font-normal text-mute">, {euros(docs.totalHT)} HT</span>}</p>
        <Link className={buttonClass()} href="/bureau">Ouvrir les documents<ArrowRight className="size-4" aria-hidden /></Link></div>
      <section className="grid gap-3" aria-labelledby="actions"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="actions" className="text-base font-semibold">Actions proposées</h2><p className="text-sm text-mute">{decided} sur {data.recommendations.length} décidées</p></div>
        <ol className={cn(cardClass, "divide-y divide-line")}>{data.recommendations.map((r) => <li key={r.id} id={r.id} className="scroll-mt-20 p-4 transition-colors first:rounded-t-2xl last:rounded-b-2xl target:bg-primary-soft/50 sm:p-6 lg:scroll-mt-4"><article aria-labelledby={`${r.id}-t`} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-8">
          <div className="flex min-w-0 gap-4"><IconTile icon={kind(r).Icon} tone={kind(r).tone} className="max-sm:hidden" />
            <div className="grid min-w-0 gap-2"><div><p className="text-xs font-medium text-mute">{kind(r).name}</p><h3 id={`${r.id}-t`} className="text-[1.0625rem] leading-snug font-semibold tracking-[-0.01em]">{r.title}</h3></div>
              <p className="text-sm text-mute">{r.why}</p><p className="text-sm"><b className="font-semibold">{r.owner} : </b>{r.action}</p>
              <Disclosure label={r.evidence.length > 1 ? `Voir les ${r.evidence.length} premiers dossiers` : "Voir le dossier"}><ul className="divide-y divide-line rounded-lg border border-line text-sm">{r.evidence.map((e) => <li key={e.sourceIds.join()} className="px-3 py-2.5 wrap-anywhere">{e.sourceIds[0].startsWith("PLAN-") ? <Link className="font-medium text-primary-ink underline underline-offset-2" href={`/regulation?visite=${e.sourceIds[0]}`}>{e.text}</Link> : e.text}<span className="block text-xs text-mute">{e.sourceIds.join(", ")}</span></li>)}</ul></Disclosure>
              <p className="text-xs text-mute">{r.caution}</p></div></div>
          <div className="grid content-start gap-3 sm:pl-13 lg:pl-0">{r.amount && <p><span className="block text-2xl font-semibold tracking-[-0.02em] tabular-nums">{euros(r.amount.value)}</span><span className="text-xs text-mute">{r.amount.label}</span></p>}
            {r.status === "pending" ? <><Badge tone="neutral" icon={Clock}>Proposé, à décider</Badge><div className="flex flex-wrap gap-2 lg:grid"><Button variant="primary" disabled={busy} onClick={() => decide(r.id, "approved")}>À faire cette semaine</Button><Button disabled={busy} onClick={() => decide(r.id, "rejected")}>Pas maintenant</Button></div></>
              : <><Badge tone={r.status === "approved" ? "good" : "neutral"} icon={r.status === "approved" ? Check : Clock}>{r.status === "approved" ? "Décidé : à faire cette semaine" : "Reporté"}</Badge><div><Button disabled={busy} onClick={() => decide(r.id, r.status === "approved" ? "rejected" : "approved")}>{r.status === "approved" ? "Reporter" : "Finalement, à faire"}</Button></div></>}</div>
        </article></li>)}</ol></section></>}
  </Page>;
}
