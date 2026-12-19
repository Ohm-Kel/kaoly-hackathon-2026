"use client";
import Link from "next/link";
import { ArrowLeft, BellRing, Check, ChevronRight, ClipboardCheck, FileText, Inbox, Info, ListChecks, PencilLine, Wrench, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Draft, Report, Visit } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { Badge, Button, cn, Disclosure, Empty, Facts, Failure, Field, IconTile, inputClass, LEVEL_ICON, LEVEL_TONE, Loading, Notice, Page, Section, Tile } from "@/lib/ui/kit";
import { day, euros, TYPE } from "@/lib/ui/labels";
import { Sphere } from "@/lib/ui/Sphere";
import { useSession } from "@/lib/ui/session";
import { ReportSummary } from "@/lib/ui/ReportSummary";
import { ReportForm } from "@/lib/ui/ReportForm";
import type { toRecover } from "@/lib/intelligence/lundi";
type Doc = { draft: Draft; visit: Visit | null; report: Report | null; clientLink: string | null };
const ANSWER = { accepted: "Accepté par le client", declined: "Refusé par le client" };
const LEVEL = { green: "Prêt à valider", orange: "À regarder", red: "À corriger" };
const CHECK = { green: "Bon", orange: "À regarder", red: "À corriger" };
const STATE = { pending: "À valider", approved: "Validé", rejected: "Refusé" };

const KIND = { invoice: "Facture", quote: "Devis" };
const when = (d: string) => new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const State = ({ draft }: { draft: Draft }) => draft.status === "pending" ? <Badge tone={LEVEL_TONE[draft.level]} icon={LEVEL_ICON[draft.level]}>{draft.totalHT === null ? "Prix à saisir" : LEVEL[draft.level]}</Badge>
  : <Badge tone={draft.status === "approved" ? "good" : "neutral"} icon={draft.status === "approved" ? Check : X}>{draft.clientAnswer ? ANSWER[draft.clientAnswer] : STATE[draft.status]}</Badge>;

const sumOf = (list: Doc[], kind: Draft["kind"]) => list.filter((d) => d.draft.kind === kind).reduce((s, d) => s + (d.draft.totalHT ?? 0), 0);
export default function Office() {
  const catalogue = useApi<{ parts: { ref: string; label: string }[] }>("/api/catalogue").data?.parts ?? [];
  const { data, error, reload } = useApi<{ mail: boolean; documents: Doc[]; recover: Awaited<ReturnType<typeof toRecover>> }>("/api/documents", 4000);
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { const asked = new URLSearchParams(location.search).get("document"); if (asked) setId(asked); }, []); // link in the email
  const [fix, setFix] = useState(false);
  const [price, setPrice] = useState("");
  const ceo = useSession()?.role === "direction";
  const [toSign, setToSign] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const docs = [...(data?.documents ?? [])].sort((a, b) => Number(a.draft.status !== "pending") - Number(b.draft.status !== "pending"));
  const doc = docs.find((d) => d.draft.id === id) ?? docs[0];
  const pick = (next: string) => { setId(next); setFix(false); setPrice(""); setToSign(false); setProblem(null); };
  async function decide(decision: "approved" | "rejected") {
    setBusy(true); setProblem(null); setToSign(false);
    const amount = Number(asked.replace(/\s/g, "").replace(",", "."));
    try {
      const done = await call<{ toSign?: boolean }>(`/api/documents/${doc.draft.id}/approve`, { decision, ...(doc.draft.kind === "quote" && asked ? { totalHT: amount } : {}) });
      setToSign(done.toSign === true);
      setId(doc.draft.id); setPrice(""); reload();
    } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  const asked = price || (doc?.draft.kind === "quote" && doc.draft.totalHT !== null ? doc.draft.totalHT.toLocaleString("fr-FR", { useGrouping: false, maximumFractionDigits: 2 }) : ""); // the proposed price, until someone changes it
  const [told, setTold] = useState<string | null>(null);
  const [made, setMade] = useState<number | null>(null);
  async function prepare() {
    setBusy(true); setProblem(null);
    try { setMade((await call<{ prepared: number }>("/api/documents/a-facturer", {})).prepared); reload(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  async function remind() {
    setBusy(true); setProblem(null); setTold(null);
    try {
      const { sent } = await call<{ sent: Record<"bureau" | "direction", number> }>("/api/documents/rappel", {});
      setTold(`Rappel envoyé ${[sent.bureau && `au bureau (${sent.bureau})`, sent.direction && `à la présidente (${sent.direction})`].filter(Boolean).join(" et ")}.`);
    } catch (e) { setTold((e as Error).message); } finally { setBusy(false); }
  }
  const draft = doc?.draft, report = doc?.report, visit = doc?.visit;
  const waiting = docs.filter((d) => d.draft.status === "pending"), closed = docs.filter((d) => d.draft.status !== "pending");
  const blocked = draft?.kind === "invoice" && draft.level === "red";
  const open = draft ? draft.checks.filter((c) => c.level !== "green") : [];
  const queue = (title: string, list: Doc[]) => list.length > 0 && <section><h2 className="px-1 pb-3 text-lg font-semibold tracking-[-0.02em]">{title} <span className="font-normal text-mute tabular-nums">({list.length})</span></h2>
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">{list.map(({ draft: d, visit: v }) => { const todo = d.checks.filter((c) => c.level !== "green"); return <li key={d.id}>
      <button type="button" aria-current={d.id === draft?.id} onClick={() => pick(d.id)} className={cn("flex w-full items-center gap-3.5 rounded-2xl border border-line bg-card/70 p-4 text-left transition hover:border-field hover:bg-card", d.id === draft?.id && "lg:border-accent lg:bg-accent-soft lg:shadow-[inset_4px_0_0_var(--color-accent)]")}>
        <IconTile icon={FileText} size="lg" className="max-sm:hidden lg:hidden xl:grid" /><span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-1"><span className="flex items-baseline justify-between gap-3"><span className="truncate font-medium">{v?.customer.name ?? d.visitId}</span><span className="shrink-0 text-sm font-semibold tabular-nums">{d.totalHT === null ? "—" : `${euros(d.totalHT)} HT`}</span></span>
          <span className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-mute">{KIND[d.kind]} · {v ? TYPE[v.type] : d.visitId} · reçu le {when(d.createdAt)}</span><State draft={d} /></span>
          {d.status === "pending" && todo[0] && <span className="line-clamp-2 text-xs wrap-anywhere text-mute">{todo[0].text}{todo.length > 1 && ` (+ ${todo.length - 1})`}</span>}</span>
        <ChevronRight className="size-4 shrink-0 text-mute lg:hidden" aria-hidden /></button></li>; })}</ul></section>;

  return <Page stacked title="Documents" lead="Ce qu'il faut valider, facturer et encaisser" intro={<>Les prix viennent du barème et du contrat. Rien n'est envoyé sans votre accord. <Link href="/relances" className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4">Relancer les factures en retard</Link></>}>
    {error && <Failure message={error} retry={reload} />}
    {!data && !error && <Loading label="Chargement des documents" />}
    {data && <><section aria-label="À traiter" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tile value={waiting.filter((d) => d.draft.kind === "invoice").length} label="Factures à valider" note={`${euros(sumOf(waiting, "invoice"))} HT`} tone={waiting.length ? "warn" : "neutral"} />
        <Tile value={waiting.filter((d) => d.draft.kind === "quote").length} label="Devis à valider" note={`${euros(sumOf(waiting, "quote"))} HT`} />
        <Tile value={closed.filter((d) => d.draft.status === "approved").length} label="Documents validés" note={`${euros(sumOf(closed.filter((d) => d.draft.status === "approved"), "invoice"))} HT facturés`} tone="good" />
        <Tile value={data.recover.late.count} label="Factures en retard, Paris" note={`${euros(data.recover.late.totalTTC)} TTC sans relance`} /></section>
      {made !== null && <Notice tone="good" role="status">{made} brouillons préparés. Chacun reste à vérifier ci-dessous.</Notice>}
      {data.recover.repairs > 0 && <section aria-labelledby="recover" className="glass grid min-w-0 gap-5 rounded-3xl p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-10">
        <div className="grid content-start gap-3"><h2 id="recover" className="text-2xl leading-tight font-semibold tracking-[-0.03em] sm:text-3xl">{data.recover.repairs} réparations sans facture retrouvée</h2><p className="text-lg"><b className="font-semibold tabular-nums">{euros(data.recover.totalHT)} HT</b> <span className="text-mute">estimés selon la grille tarifaire</span></p>
          <p className="text-sm text-mute">Après six semaines, la règle interne ne permet plus de facturer. Vérifiez la garantie et une facture sans numéro de bon avant de valider.</p>
          <div className="flex flex-wrap gap-2"><Button variant="primary" size="touch" busy={busy} onClick={prepare}>Préparer les {data.recover.repairs} brouillons</Button></div></div>
        <div className="min-w-0"><h3 className="pb-1 font-semibold">Les plus urgentes</h3><ul className="divide-y divide-line border-y border-line">{data.recover.next.map((r) => <li key={r.id} className="flex items-baseline justify-between gap-3 py-2.5"><span className="min-w-0"><span className="block truncate font-medium">{r.customer}</span><span className="text-sm text-mute">{r.branch} · à facturer avant le {r.deadline.split("-").reverse().join("/")}</span></span><span className="font-semibold whitespace-nowrap tabular-nums">{euros(r.totalHT)}</span></li>)}</ul></div></section>}</>}
    {data && !docs.length && !data.recover.repairs && <Empty icon={Inbox} title="Aucun document pour l'instant">Ils arrivent ici dès qu'un technicien envoie son compte rendu.</Empty>}
    {doc && draft && <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)] xl:grid-cols-[29rem_minmax(0,1fr)]">
      <div tabIndex={-1} className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-7 lg:glass lg:sticky lg:top-4 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto lg:rounded-3xl lg:p-5", id && "max-lg:hidden")}>{queue("Documents à valider", waiting)}{data?.mail && waiting.length > 0 && <div className="grid justify-items-start gap-2 px-1"><Button disabled={busy} onClick={remind}><BellRing className="size-4" aria-hidden />Envoyer un rappel maintenant</Button><p role="status" className="text-sm text-mute">{told ?? "Sans décision, un rappel part aussi chaque matin ouvré."}</p></div>}{queue("Déjà traités", closed)}</div>
      <article key={draft.id} className={cn("min-w-0", !id && "hidden lg:block")} aria-labelledby="doc-title">
        <Button variant="ghost" className="mb-3 -ml-2 lg:hidden" onClick={() => { setId(null); setFix(false); setProblem(null); }}><ArrowLeft className="size-4" aria-hidden />Retour aux documents</Button>
        <div className="glass relative rounded-3xl"><Sphere name="documents" eager className="absolute! -top-16 right-5 w-28 sm:right-10 sm:w-40 xl:-top-20 xl:right-12 xl:w-56" />
        <header className="grid gap-3 p-5 pr-28 sm:p-8 sm:pr-56 sm:pb-6 xl:pr-80"><h2 id="doc-title" className="text-[1.75rem] leading-tight font-semibold tracking-[-0.035em] sm:text-4xl">{draft.status === "approved" ? KIND[draft.kind] : draft.kind === "invoice" ? "Brouillon de facture" : "Brouillon de devis"}</h2>
          <State draft={draft} />
          <p className="text-5xl leading-none font-semibold tracking-[-0.045em] whitespace-nowrap tabular-nums sm:text-6xl xl:text-7xl">{draft.totalHT === null ? "Prix à saisir" : <>{euros(draft.totalHT).replace(/\u202f/g, "\u00a0")} <span className="text-2xl font-normal tracking-normal sm:text-3xl">HT</span></>}</p>
          <p className="text-mute">{visit?.customer.name} · {draft.visitId} · reçu le {when(draft.createdAt)}</p></header>
        {fix && visit ? <div className="grid max-w-xl gap-3 border-t border-line p-5 sm:p-8"><ReportForm office visit={visit} initial={report} onDone={() => { setFix(false); setProblem(null); reload(); }} /><Button variant="ghost" size="touch" onClick={() => setFix(false)}>Annuler la correction</Button></div> : <>
          <div className="grid gap-9 border-t border-line p-5 sm:p-8">
            {draft.status === "pending" && (open.length > 0 ? <Notice tone={LEVEL_TONE[draft.level]} title={blocked ? "À corriger avant de pouvoir valider" : "À regarder avant de valider"}><ul className="mt-0.5 grid gap-1">{open.map((c, i) => <li key={i}>{c.text}</li>)}</ul></Notice>
              : <Notice tone="good" title="Prêt à valider">Aucun point à corriger. Relisez, puis validez.</Notice>)}
            <div className="grid gap-7 xl:grid-cols-2">
              {report && <Section title="Compte rendu du technicien" icon={ClipboardCheck}>
                <ReportSummary report={report} label={(ref) => catalogue.find((c) => c.ref === ref)?.label ?? ref} />
                <p className="text-xs text-mute">Saisi {report.source === "voice" ? "à la voix" : "à la main"} par le technicien</p>
                {report.transcript.length > 0 && <Disclosure label="Paroles du technicien"><ul className="grid gap-1.5 text-sm">{report.transcript.filter((m) => m.role === "technician").map((m, i) => <li key={i} className="wrap-anywhere">« {m.text} »</li>)}</ul></Disclosure>}</Section>}
              {visit && <Section title="Visite" icon={Wrench}><Facts items={[["Intervention", `${TYPE[visit.type]} du ${day(visit.date)}`], ["Technicien", visit.technician.name && `${visit.technician.name}, ${visit.branch}`], ["Appareil", visit.equipment && `${visit.equipment.type}, ${visit.equipment.brand}`], ["Contrat", visit.contract?.plan ?? "Aucun"], ["Agence", !visit.technician.name && visit.branch], ["Numéro", draft.visitId]]} /></Section>}
            </div>
            <Section title="Aperçu du document" icon={FileText} aside={draft.status !== "approved" && <Badge>Brouillon, non envoyé</Badge>}>
              <div className="rounded-sm border border-line bg-card shadow-lift"><div className="flex flex-wrap justify-between gap-3 border-b border-line p-5 text-sm"><div><p className="font-semibold">Brévane Froid &amp; Cuisine</p><p className="text-mute">{KIND[draft.kind]}{draft.status !== "approved" && ", brouillon"} {draft.id}</p></div>
                <div className="min-w-0 sm:text-right"><p className="font-medium">{visit?.customer.name}</p><p className="text-mute">{visit?.customer.address}</p></div></div>
                <table className="w-full text-left text-sm"><thead className="text-xs text-mute"><tr><th className="px-4 py-2.5 font-medium">Ligne</th><th className="px-4 py-2.5 text-right font-medium">Montant HT</th></tr></thead>
                  <tbody>{draft.lines.map((l, i) => <tr key={i} className="border-t border-line align-top"><td className="px-4 py-3 wrap-anywhere">{l.label}<span className="block text-xs text-mute">{l.detail}</span></td><td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{draft.totalHT === null ? "à saisir" : euros(l.amount)}</td></tr>)}</tbody>
                  {draft.totalHT !== null && <tfoot><tr className="border-t border-line bg-hover font-semibold"><td className="px-4 py-3">Total HT</td><td className="px-4 py-3 text-right text-base whitespace-nowrap tabular-nums">{euros(draft.totalHT)}</td></tr></tfoot>}</table></div></Section>
            <Section title="Contrôles" icon={ListChecks}><ul className="grid gap-2 text-sm">{draft.checks.map((c, i) => <li key={i} className="grid gap-1 sm:grid-cols-[7rem_1fr]"><Badge tone={LEVEL_TONE[c.level]} icon={LEVEL_ICON[c.level]}>{CHECK[c.level]}</Badge><span>{c.text}</span></li>)}</ul></Section>
          </div>
          <footer className="grid gap-4 rounded-b-3xl border-t-2 border-accent/60 p-5 sm:px-8">
            {problem && <Failure message={problem} />}
            {draft.status === "pending" ? <>
              {draft.kind === "quote" && <div className="grid items-end gap-3 sm:grid-cols-[14rem_1fr]"><Field label="Prix du devis, en euros HT"><input className={inputClass} inputMode="decimal" value={asked} onChange={(e) => setPrice(e.target.value || " ")} /></Field>
                <p className="text-sm text-mute">{ceo ? "Votre validation vaut signature." : "Au-delà de 20 000 €, le devis part à la signature de la présidente."}</p></div>}
              {toSign && <Notice tone="good" role="status" title="Prix enregistré">Le devis attend maintenant la signature de la présidente, dans ses documents.</Notice>}
              <div className="flex flex-wrap items-center gap-2.5"><p className="mr-auto flex items-center gap-2 text-accent-ink max-xl:basis-full"><Info className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />Validation humaine requise.</p><Button variant="primary" className="min-h-12 px-8! max-sm:basis-full" disabled={busy || (draft.kind === "invoice" ? blocked : !asked.trim())} onClick={() => decide("approved")}><Check className="size-4" aria-hidden />Valider</Button>
                {report && <Button className="min-h-12 max-sm:flex-1" disabled={busy} onClick={() => setFix(true)}><PencilLine className="size-4" aria-hidden />{blocked ? "Corriger pour pouvoir valider" : "Corriger le compte rendu"}</Button>}
                <Button variant="danger" className="min-h-12 max-sm:flex-1" disabled={busy} onClick={() => decide("rejected")}>Refuser</Button></div></>
            : <Notice role="status" tone={draft.status === "approved" ? "good" : "warn"} title={`${STATE[draft.status]}${draft.decidedAt ? ` le ${new Date(draft.decidedAt).toLocaleString("fr-FR")}` : ""}${draft.decidedBy === "ceo" ? ", par la présidente" : draft.decidedBy === "office" ? ", par le bureau" : draft.decidedBy ? `. ${draft.decidedBy}` : ""}`}>{draft.status === "approved" && <><p>{data?.mail ? "La copie du client part dans la boîte de démonstration de l'équipe." : "Le courriel n'est pas configuré : rien n'a été envoyé."}{draft.clientAnswer && ` ${ANSWER[draft.clientAnswer]} le ${when(draft.clientAnswerAt!)}.`}</p>{doc.clientLink && <a className="mt-1 inline-block font-medium underline underline-offset-2" href={doc.clientLink} target="_blank" rel="noreferrer">Voir ce que reçoit le client</a>}</>}</Notice>}
          </footer></>}</div></article></div>}
  </Page>;
}
