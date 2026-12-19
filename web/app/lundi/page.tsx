"use client";
import { ArrowRight, Banknote, CalendarX2, Check, Clock, FileCheck2, PackageSearch, Receipt, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { call, useApi } from "@/lib/ui/api";
import { Badge, Button, buttonClass, cn, Disclosure, Failure, IconTile, Loading, Page, Tile, type Tone } from "@/lib/ui/kit";
import { euros } from "@/lib/ui/labels";
import { Sphere } from "@/lib/ui/Sphere";
import { ResetDemo } from "@/lib/ui/ResetDemo";
import type { getLundi } from "@/lib/intelligence/lundi";
type Data = Awaited<ReturnType<typeof getLundi>>;
type Rec = Data["recommendations"][number];
/** How each recommendation is named. The figures always come from the service. */
const KIND: Record<string, { name: string; Icon: LucideIcon; tone: Tone }> = {
  "REC-visites-a-verifier": { name: "Retours à vérifier", Icon: CalendarX2, tone: "brand" },
  "REC-pieces-en-stock": { name: "Interventions à débloquer", Icon: PackageSearch, tone: "warn" },
  "REC-factures-a-faire": { name: "Réparations à facturer", Icon: Receipt, tone: "brand" },
  "REC-relances": { name: "Créances à relancer", Icon: Banknote, tone: "brand" },
  "REC-points-ouverts": { name: "Points ouverts", Icon: Wrench, tone: "stone" },
};
const kind = (r: Rec) => KIND[r.id] ?? { name: r.owner, Icon: FileCheck2, tone: "neutral" as Tone };
const whole = (n: number) => Math.round(n).toLocaleString("fr-FR").replace(/\s/g, "\u00a0");
const figure = "font-semibold tracking-[-0.045em] whitespace-nowrap tabular-nums";

const days = (n: number) => `${n} jours`, pct = (n: number) => `${n.toLocaleString("fr-FR")} %`;
/** Facts by branch, then what they could become, then what the assistant did. Each block says what kind of figure it shows. */
function Results({ data: { branches: { Paris, Lyon }, projection, usual, live } }: { data: Data["performance"] }) {
  const rows: [string, string, string][] = [["Visites terminées", whole(Paris.visits), whole(Lyon.visits)], ["Dépannages réglés à la première visite", pct(Paris.fixed), pct(Lyon.fixed)], ["Dépannages où il manquait une pièce", pct(Paris.partMissing), pct(Lyon.partMissing)],
    ["De la visite à la facture, délai médian", days(Paris.invoiceDays), days(Lyon.invoiceDays)], ["Interventions facturées, HT", `${whole(Paris.visitsHT)} €`, `${whole(Lyon.visitsHT)} €`], ["Factures échues non payées, TTC", `${whole(Paris.lateTTC)} €`, `${whole(Lyon.lateTTC)} €`]];
  const head = "flex flex-wrap items-center justify-between gap-2", title = "text-xl font-semibold tracking-[-0.025em]";
  return <section aria-labelledby="results" className="grid gap-5"><h2 id="results" className="text-[1.75rem] leading-tight font-semibold tracking-[-0.03em] sm:text-4xl">Performance</h2>
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="glass grid min-w-0 gap-4 rounded-3xl p-5 sm:p-8"><div className={head}><h3 className={title}>Paris et Lyon, sur douze mois</h3><Badge tone="good" icon={Check}>Constaté</Badge></div>
        <table className="w-full text-left"><thead className="border-b border-line text-sm text-mute"><tr><th className="py-2 pr-3 font-medium"><span className="sr-only">Mesure</span></th><th className="py-2 pr-3 text-right font-medium">Paris</th><th className="py-2 text-right font-medium">Lyon</th></tr></thead>
          <tbody>{rows.map(([label, a, b]) => <tr key={label} className="border-b border-line last:border-0"><th scope="row" className="py-3 pr-3 font-normal">{label}</th><td className="py-3 pr-3 text-right font-semibold whitespace-nowrap tabular-nums">{a}</td><td className="py-3 text-right font-semibold whitespace-nowrap tabular-nums">{b}</td></tr>)}</tbody></table>
        <p className="text-sm text-mute">Décembre 2025 à novembre 2026, d'après les logiciels de chaque agence. Les impayés sont au 1er décembre, relancés ou non.</p></div>
      <div className="grid min-w-0 gap-5">
        <div className="glass grid gap-3 rounded-3xl p-5 sm:p-8"><div className={head}><h3 className={title}>Si Lyon facturait aussi vite que Paris</h3><Badge tone="warn" icon={Clock}>Projection</Badge></div>
          <p className={cn(figure, "text-4xl leading-none sm:text-5xl")}>≈ {whole(Math.round(projection.cash / 1000) * 1000)} €</p><p>encaissables {projection.from - projection.to} jours plus tôt, une seule fois.</p>
          <p className="text-sm text-mute">Calcul : {whole(projection.yearHT)} € HT d'interventions par an, divisés par 365, fois {projection.from - projection.to} jours. C'est de la trésorerie, pas du chiffre d'affaires en plus.</p></div>
        <div className="glass grid gap-3 rounded-3xl p-5 sm:p-8"><div className={head}><h3 className={title}>L'assistant est-il fiable ?</h3><Badge tone="good" icon={Check}>Mesuré</Badge></div>
          <ul className="divide-y divide-line">{[["Prix identique à l'ancienne facture, à 2 centimes près", "97,7 %", "90,8 %"], ["Bonne pièce parmi les trois proposées", "68 %", "70,4 %"], ["Visite finie quand l'assistant appelle", pct(usual.Paris), pct(usual.Lyon)]].map(([t, a, b]) => <li key={t} className="py-2.5"><span className="block">{t}</span><span className="text-sm text-mute">Paris <b className="font-semibold text-ink">{a}</b>, Lyon <b className="font-semibold text-ink">{b}</b></span></li>)}</ul>
          <p className="text-sm text-mute">Testé sur l'historique de Brévane. Une personne valide toujours.</p></div></div></div>
    <div className="grid gap-3"><div className={head}><h3 className={title}>Fait avec Premier Passage</h3><Badge icon={Clock}>En direct, dans cette démonstration</Badge></div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5"><Tile value={live.reports} label="Comptes rendus reçus" note={`dont ${live.spoken} par l'assistant`} /><Tile value={live.pending} label="Documents à valider" /><Tile value={live.invoices} label="Factures validées" note={`${euros(live.invoicedHT)} HT`} /><Tile value={live.letters} label="Relances envoyées" /><Tile value={live.trips} label="Trajets annulés" note="par la régulation" /></div></div>
  </section>;
}
export default function Lundi() {
  const { data, error, reload } = useApi<Data>("/api/lundi", 10000);
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  async function decide(id: string, decision: "approved" | "rejected") {
    setBusy(true); setProblem(null);
    setPrepared(0);
    try { const done = await call<{ prepared: number }>(`/api/recommendations/${id}`, { decision }); setPrepared(done.prepared); reload(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  const docs = data?.pendingDocuments, recs = data?.recommendations ?? [];
  const decided = recs.filter((r) => r.status !== "pending").length;
  const late = recs.find((r) => r.id === "REC-relances"), bill = recs.find((r) => r.id === "REC-factures-a-faire");
  const rest = recs.filter((r) => r !== late && r !== bill);
  return <Page width="max-w-[88rem]" title="Lundi" lead="La semaine de l'entreprise, et vos décisions" intro={data ? `Calculé sur les données de Brévane au ${new Date(`${data.snapshotDate}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ")}. Chaque point cite ses sources.` : "Chaque point cite ses sources."}>
    {(error || problem) && <Failure message={(problem ?? error)!} retry={reload} />}
    {!data && !error && <Loading label="Chargement des décisions" />}
    {data && docs && <>
      <section aria-label="Chiffres de la semaine" className="grid gap-5">
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]">
          {late?.amount && <a href={`#${late.id}`} className="glass group relative flex min-h-52 items-center rounded-3xl p-6 pt-10 transition-shadow hover:shadow-lift sm:min-h-60 sm:p-10">
            <span className="relative z-10 min-w-0"><span className={cn(figure, "block text-[3rem] leading-none sm:text-7xl xl:text-[5.25rem]")}>{whole(late.amount.value)} €</span>
              <span className="mt-4 block max-w-[17rem] sm:max-w-none sm:text-lg">Créances en retard sans relance enregistrée · TTC</span><span className="mt-1 block text-accent-ink sm:text-lg">{late.count.toLocaleString("fr-FR")} factures · Paris</span></span>
            <Sphere name="documents" eager className="absolute! -top-9 right-4 w-20 sm:top-auto sm:right-8 sm:w-36 md:w-48 xl:-top-14 xl:right-14 xl:w-[17rem]" /></a>}
          {bill?.amount && <a href={`#${bill.id}`} className="glass group flex items-center rounded-3xl p-6 transition-shadow hover:shadow-lift sm:p-10 lg:p-8 xl:p-10">
            <span><span className={cn(figure, "block text-[2.75rem] leading-none sm:text-6xl")}>{whole(bill.amount.value)} € <span className="text-2xl font-normal tracking-normal sm:text-3xl">HT</span></span>
              <span className="mt-4 block sm:text-lg">{bill.count.toLocaleString("fr-FR")} réparations à facturer</span><span className="mt-1 block text-sm text-mute">Estimé selon la grille tarifaire</span></span></a>}
        </div>
        <ul className="grid border-b border-line max-sm:divide-y max-sm:divide-line sm:grid-cols-3 sm:divide-x sm:divide-line sm:pb-5">{rest.map((r) => <li key={r.id}>
          <a href={`#${r.id}`} className="group flex items-center gap-4 rounded-lg py-3 sm:px-5 xl:gap-6 xl:px-8"><span className={cn(figure, "min-w-12 text-4xl leading-none xl:text-5xl")}>{r.count.toLocaleString("fr-FR")}</span>
            <span className="border-l border-field/60 py-1 pl-4 leading-snug underline-offset-4 decoration-accent group-hover:underline xl:pl-6 xl:text-lg">{kind(r).name}</span></a></li>)}</ul>
        <p className="text-sm text-mute">Ces chiffres mesurent des choses différentes. Ils ne s'additionnent pas.</p></section>
      <Results data={data.performance} />
      <section aria-labelledby="actions"><div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-line pb-4"><h2 id="actions" className="text-[1.75rem] leading-tight font-semibold tracking-[-0.03em] sm:text-4xl">À décider cette semaine</h2>
        <p className="text-accent-ink sm:border-l sm:border-line sm:pl-6 sm:text-lg">{decided} sur {recs.length} décidées</p></div>
        <ol>{recs.map((r) => <li key={r.id} id={r.id} className="scroll-mt-4 border-b border-line transition-colors target:bg-accent-soft/60"><article aria-labelledby={`${r.id}-t`} className="grid gap-5 py-6 sm:px-2 lg:grid-cols-[minmax(0,1fr)_15.5rem] lg:gap-12">
          <div className="flex min-w-0 gap-4 sm:gap-7"><IconTile icon={kind(r).Icon} tone={kind(r).tone} size="xl" className="max-sm:hidden" />
            <div className="grid min-w-0 gap-2.5"><h3 id={`${r.id}-t`} className="text-xl leading-snug font-semibold tracking-[-0.02em]">{r.title}</h3>
              {r.amount && <p><b className="font-semibold tabular-nums">{euros(r.amount.value)}</b> <span className="text-mute">{r.amount.label}</span></p>}
              <p className="max-w-3xl text-mute">{r.why}</p><p className="max-w-3xl"><b className="font-semibold">{r.owner} : </b>{r.action}</p>
              <Disclosure label={r.evidence.length > 1 ? `Voir les ${r.evidence.length} premiers dossiers` : "Voir le dossier"}><ul className="max-w-3xl divide-y divide-line border-y border-line text-sm">{r.evidence.map((e) => <li key={e.sourceIds.join()} className="py-3 wrap-anywhere">{e.sourceIds[0].startsWith("PLAN-") ? <Link className="font-medium text-accent-ink underline underline-offset-2" href={`/regulation?visite=${e.sourceIds[0]}`}>{e.text}</Link> : e.text}<span className="block text-xs text-mute">{e.sourceIds.join(", ")}</span></li>)}</ul></Disclosure>
              <p className="max-w-3xl text-sm text-mute">{r.caution}</p></div></div>
          <div className="grid content-start gap-3 sm:pl-21 lg:pl-0">
            {r.status === "pending" ? <><div className="flex flex-wrap gap-2 lg:grid"><Button variant="primary" className="min-h-12" disabled={busy} onClick={() => decide(r.id, "approved")}>{r.id === "REC-factures-a-faire" ? `Préparer les ${r.count} factures` : r.id === "REC-relances" ? "Lancer les relances" : "À faire cette semaine"}</Button><Button disabled={busy} onClick={() => decide(r.id, "rejected")}>Pas maintenant</Button></div><p className="flex items-center gap-1.5 text-sm text-mute"><Clock className="size-3.5" aria-hidden />Proposé, à décider</p></>
              : <><Badge tone={r.status === "approved" ? "good" : "neutral"} icon={r.status === "approved" ? Check : Clock}>{r.status !== "approved" ? "Reporté" : r.id === "REC-factures-a-faire" ? "Brouillons préparés" : r.id === "REC-relances" ? "Relances lancées" : "Décidé : à faire cette semaine"}</Badge>{r.id === "REC-relances" && r.status === "approved" && <><p className="text-sm text-mute">Chaque lettre est relue avant de partir.</p><Link className={buttonClass()} href="/relances">Relire les lettres<ArrowRight className="size-4" aria-hidden /></Link></>}{r.id === "REC-factures-a-faire" && r.status === "approved" && <><p className="text-sm text-mute" role="status">{prepared > 0 ? `${prepared} brouillons viennent d'être envoyés au bureau.` : "Les brouillons sont au bureau."} Chacun reste à valider.</p><Link className={buttonClass()} href="/bureau">Voir les brouillons<ArrowRight className="size-4" aria-hidden /></Link></>}<div><Button disabled={busy} onClick={() => decide(r.id, r.status === "approved" ? "rejected" : "approved")}>{r.status === "approved" ? "Reporter" : "Finalement, à faire"}</Button></div></>}</div>
        </article></li>)}</ol></section>
      <div className="flex flex-wrap items-center justify-between gap-4"><p className="text-lg"><b className="font-semibold">{docs.count ? `${docs.count} document${docs.count > 1 ? "s" : ""} à valider au bureau` : "Aucun document en attente au bureau"}</b>{docs.count > 0 && <span className="text-mute">, {euros(docs.totalHT)} HT</span>}</p>
        <Link className={buttonClass()} href="/bureau">Ouvrir les documents<ArrowRight className="size-4" aria-hidden /></Link></div><div className="border-t border-line pt-4"><ResetDemo /></div></>}
  </Page>;
}
