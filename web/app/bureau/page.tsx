"use client";
import { ArrowLeft, Check, ChevronRight, CircleAlert, ClipboardCheck, FileCheck2, FileText, Inbox, ListChecks, PencilLine, Wrench, X } from "lucide-react";
import { useState } from "react";
import type { Draft, Report, Visit } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { Badge, Button, cardClass, cn, Disclosure, Empty, Facts, Failure, Field, inputClass, LEVEL_ICON, LEVEL_TONE, Loading, Notice, Page, Section } from "@/lib/ui/kit";
import { day, euros, OUTCOME, TYPE, UNSURE } from "@/lib/ui/labels";
import { ReportForm } from "@/lib/ui/ReportForm";
type Doc = { draft: Draft; visit: Visit | null; report: Report | null };
const LEVEL = { green: "Prêt à valider", orange: "À regarder", red: "À corriger" };
const CHECK = { green: "Bon", orange: "À regarder", red: "À corriger" };
const STATE = { pending: "À valider", approved: "Validé", rejected: "Refusé" };

const KIND = { invoice: "Facture", quote: "Devis" };
const when = (d: string) => new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const State = ({ draft }: { draft: Draft }) => draft.status === "pending" ? <Badge tone={LEVEL_TONE[draft.level]} icon={LEVEL_ICON[draft.level]}>{draft.totalHT === null ? "Prix à saisir" : LEVEL[draft.level]}</Badge>
  : <Badge tone={draft.status === "approved" ? "good" : "neutral"} icon={draft.status === "approved" ? Check : X}>{STATE[draft.status]}</Badge>;

export default function Office() {
  const catalogue = useApi<{ parts: { ref: string; label: string }[] }>("/api/catalogue").data?.parts ?? [];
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
  const draft = doc?.draft, report = doc?.report, visit = doc?.visit;
  const waiting = docs.filter((d) => d.draft.status === "pending"), closed = docs.filter((d) => d.draft.status !== "pending");
  const blocked = draft?.kind === "invoice" && draft.level === "red";
  const open = draft ? draft.checks.filter((c) => c.level !== "green") : [];
  const queue = (title: string, list: Doc[]) => list.length > 0 && <section><h2 className="flex items-center justify-between border-b border-line bg-hover px-4 py-2.5 text-xs font-medium text-mute"><span>{title}</span><span className="tabular-nums">{list.length}</span></h2>
    <ul>{list.map(({ draft: d, visit: v }) => { const todo = d.checks.filter((c) => c.level !== "green"); return <li key={d.id} className="border-b border-line last:border-0">
      <button type="button" aria-current={d.id === draft?.id} onClick={() => pick(d.id)} className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-hover focus-visible:-outline-offset-2", d.id === draft?.id && "lg:bg-primary-soft lg:shadow-[inset_3px_0_0_var(--color-primary)]")}>
        <span className="grid min-w-0 flex-1 gap-1"><span className="flex items-baseline justify-between gap-3"><span className="truncate font-medium">{v?.customer.name ?? d.visitId}</span><span className="shrink-0 text-sm font-semibold tabular-nums">{d.totalHT === null ? "—" : `${euros(d.totalHT)} HT`}</span></span>
          <span className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-mute">{KIND[d.kind]} · {v ? TYPE[v.type] : d.visitId} · reçu le {when(d.createdAt)}</span><State draft={d} /></span>
          {d.status === "pending" && todo[0] && <span className="text-xs wrap-anywhere text-mute">{todo[0].text}{todo.length > 1 && ` (+ ${todo.length - 1})`}</span>}</span>
        <ChevronRight className="size-4 shrink-0 text-mute lg:hidden" aria-hidden /></button></li>; })}</ul></section>;

  return <Page icon={FileCheck2} tone="good" title="Documents à valider" intro="Les prix viennent du barème et du contrat. Rien n'est envoyé sans votre accord.">
    {error && <Failure message={error} retry={reload} />}
    {!data && !error && <Loading label="Chargement des documents" />}
    {data && !docs.length && <Empty icon={Inbox} title="Aucun document pour l'instant">Ils arrivent ici dès qu'un technicien envoie son compte rendu.</Empty>}
    {doc && draft && <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)]">
      <div className={cn(cardClass, "overflow-hidden lg:sticky lg:top-5 lg:max-h-[calc(100dvh-2.5rem)] lg:overflow-y-auto", id && "hidden lg:block")}>{queue("À valider", waiting)}{queue("Déjà traités", closed)}</div>
      <article key={draft.id} className={cn("min-w-0", !id && "hidden lg:block")} aria-labelledby="doc-title">
        <Button variant="ghost" className="mb-3 -ml-2 lg:hidden" onClick={() => { setId(null); setFix(false); setProblem(null); }}><ArrowLeft className="size-4" aria-hidden />Retour aux documents</Button>
        <div className={cardClass}>
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-4 sm:px-6"><div className="min-w-0"><h2 id="doc-title" className="text-lg font-semibold">{draft.kind === "invoice" ? "Brouillon de facture" : "Brouillon de devis"}</h2>
          <p className="text-sm text-mute">{visit?.customer.name} · reçu le {when(draft.createdAt)}</p></div><State draft={draft} /></header>
        {fix && visit ? <div className="grid max-w-xl gap-3 p-4 sm:p-6"><ReportForm office visit={visit} initial={report} onDone={() => { setFix(false); setProblem(null); reload(); }} /><Button variant="ghost" size="touch" onClick={() => setFix(false)}>Annuler la correction</Button></div> : <>
          <div className="grid gap-7 p-4 sm:p-6">
            {draft.status === "pending" && (open.length > 0 ? <Notice tone={LEVEL_TONE[draft.level]} title={blocked ? "À corriger avant de pouvoir valider" : "À regarder avant de valider"}><ul className="mt-0.5 grid gap-1">{open.map((c, i) => <li key={i}>{c.text}</li>)}</ul></Notice>
              : <Notice tone="good" title="Prêt à valider">Aucun point à corriger. Relisez, puis validez.</Notice>)}
            <div className="grid gap-7 xl:grid-cols-2">
              {report && <Section title="Compte rendu du technicien" icon={ClipboardCheck}>
                <Facts items={[["Résultat", OUTCOME[report.outcome]], ["Temps sur place", report.minutes ? `${report.minutes} min` : "Non renseigné"],
                  ["Pièces posées", report.parts.length ? <ul className="grid gap-1">{report.parts.map((p) => <li key={p.ref}>{p.ref.startsWith("FLUID-") ? `${p.qty.toLocaleString("fr-FR")} kg` : `${p.qty} ×`} {catalogue.find((c) => c.ref === p.ref)?.label ?? p.ref} <span className="text-mute">({p.ref})</span>{!p.certain && <span className="flex items-center gap-1 font-medium text-bad-ink"><CircleAlert className="size-3.5" aria-hidden />Référence à confirmer</span>}</li>)}</ul> : "Aucune"],
                  ["À identifier", report.summary?.startsWith(UNSURE) && <span className="font-medium text-bad-ink">{report.summary.replace(UNSURE, "")}</span>],
                  ["Remarques", report.observations ?? (report.summary?.startsWith(UNSURE) ? null : report.summary)], ["Saisie", report.source === "voice" ? "À la voix" : "À la main"]]} />
                {report.transcript.length > 0 && <Disclosure label="Paroles du technicien"><ul className="grid gap-1.5 text-sm">{report.transcript.filter((m) => m.role === "technician").map((m, i) => <li key={i} className="wrap-anywhere">« {m.text} »</li>)}</ul></Disclosure>}</Section>}
              {visit && <Section title="Visite" icon={Wrench} tone="violet"><Facts items={[["Intervention", `${TYPE[visit.type]} du ${day(visit.date)}`], ["Technicien", `${visit.technician.name}, ${visit.branch}`], ["Appareil", visit.equipment && `${visit.equipment.type}, ${visit.equipment.brand}`], ["Contrat", visit.contract?.plan ?? "Aucun"], ["Numéro", draft.visitId]]} /></Section>}
            </div>
            <Section title="Aperçu du document" icon={FileText} aside={<Badge>Brouillon, non envoyé</Badge>}>
              <div className="rounded-lg border border-line"><div className="flex flex-wrap justify-between gap-3 border-b border-line p-4 text-sm"><div><p className="font-semibold">Brévane Froid &amp; Cuisine</p><p className="text-mute">{KIND[draft.kind]}, brouillon {draft.id}</p></div>
                <div className="min-w-0 sm:text-right"><p className="font-medium">{visit?.customer.name}</p><p className="text-mute">{visit?.customer.address}</p></div></div>
                <table className="w-full text-left text-sm"><thead className="text-xs text-mute"><tr><th className="px-4 py-2.5 font-medium">Ligne</th><th className="px-4 py-2.5 text-right font-medium">Montant HT</th></tr></thead>
                  <tbody>{draft.lines.map((l, i) => <tr key={i} className="border-t border-line align-top"><td className="px-4 py-3 wrap-anywhere">{l.label}<span className="block text-xs text-mute">{l.detail}</span></td><td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{draft.totalHT === null ? "à saisir" : euros(l.amount)}</td></tr>)}</tbody>
                  {draft.totalHT !== null && <tfoot><tr className="border-t border-line bg-hover font-semibold"><td className="px-4 py-3">Total HT</td><td className="px-4 py-3 text-right text-base whitespace-nowrap tabular-nums">{euros(draft.totalHT)}</td></tr></tfoot>}</table></div></Section>
            <Section title="Contrôles" icon={ListChecks} tone="good"><ul className="grid gap-2 text-sm">{draft.checks.map((c, i) => <li key={i} className="grid gap-1 sm:grid-cols-[7rem_1fr]"><Badge tone={LEVEL_TONE[c.level]} icon={LEVEL_ICON[c.level]}>{CHECK[c.level]}</Badge><span>{c.text}</span></li>)}</ul></Section>
          </div>
          <footer className="grid gap-4 rounded-b-xl border-t border-line bg-hover p-4 sm:sticky sm:bottom-0 sm:px-6">
            {problem && <Failure message={problem} />}
            {draft.status === "pending" ? <>
              {draft.kind === "quote" && <div className="grid items-end gap-3 sm:grid-cols-[14rem_1fr]"><Field label="Prix du devis, en euros HT"><input className={inputClass} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
                <label className="flex min-h-10 items-center gap-2.5 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-primary" checked={ceo} onChange={(e) => setCeo(e.target.checked)} />Signature de la présidente (obligatoire au-delà de 20 000 €)</label></div>}
              <div className="flex flex-wrap gap-2"><Button variant="primary" className="basis-full sm:basis-auto" disabled={busy || (draft.kind === "invoice" ? blocked : !price)} onClick={() => decide("approved")}><Check className="size-4" aria-hidden />Valider</Button>
                <Button className="flex-1 sm:flex-none" disabled={busy} onClick={() => setFix(true)}><PencilLine className="size-4" aria-hidden />{blocked ? "Corriger pour pouvoir valider" : "Corriger le compte rendu"}</Button>
                <Button variant="danger" className="flex-1 sm:ml-auto sm:flex-none" disabled={busy} onClick={() => decide("rejected")}>Refuser</Button></div></>
            : <Notice role="status" tone={draft.status === "approved" ? "good" : "warn"} title={`${STATE[draft.status]}${draft.decidedAt ? ` le ${new Date(draft.decidedAt).toLocaleString("fr-FR")}` : ""}${draft.decidedBy === "ceo" ? ", par la présidente" : draft.decidedBy === "office" ? ", par le bureau" : draft.decidedBy ? `. ${draft.decidedBy}` : ""}`}>{draft.status === "approved" && "Rien n'a été envoyé au client depuis cet écran."}</Notice>}
          </footer></>}</div></article></div>}
  </Page>;
}
