"use client";
import { AlertTriangle, Building2, CalendarDays, Check, ChevronLeft, ChevronRight, ListFilter, PackageSearch, PhoneCall, Route, Search, SearchCheck, SearchX, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { InterventionPacket, Visit, VisitStatus } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { Badge, Button, cardClass, cn, Disclosure, Empty, Facts, Failure, inputClass, Loading, Notice, Page, Section, statusText, statusTone, Timeline, type Step } from "@/lib/ui/kit";
import { Sphere } from "@/lib/ui/Sphere";
import { day, PRIORITY, STATUS, TYPE } from "@/lib/ui/labels";

type Decision = "go" | "call" | "cancel" | "reopen";
const OPEN: VisitStatus[] = ["scheduled", "needs_review", "ready", "awaiting_part", "cancelled"];
const short = (d: string) => new Date(`${d}T12:00`).toLocaleDateString("fr-FR");
const hours = (slot: string) => slot.replace("-", " à ");
const machine = (v: Visit) => v.equipment ? `${v.equipment.type}, ${v.equipment.brand}` : "Appareil à préciser";
const doubt = (v: InterventionPacket) => v.preflight.necessity.status === "to_check";
/** Why a visit must be checked, read from the evidence the service cites: a machine record, or an earlier visit. */
const doubtTitle = (v: InterventionPacket) => v.preflight.necessity.evidence.some((id) => id.startsWith("EQ-")) ? "Machine à confirmer avant le départ" : "Cette visite a peut-être déjà été faite";
const Advice = ({ visit }: { visit: InterventionPacket }) => doubt(visit) ? <Badge tone="warn" icon={AlertTriangle}>À vérifier</Badge> : <Badge tone="good" icon={Check}>Visite utile</Badge>;
const State = ({ status }: { status: VisitStatus }) => <Badge tone={statusTone(status)}>{statusText(status)}</Badge>;
const Priority = ({ visit }: { visit: Visit }) => <span className={cn("text-sm", "inline-flex items-center gap-1.5", visit.priority === "P1" && "font-semibold text-bad-ink")}>{visit.priority === "P1" && <span className="size-1.5 rounded-full bg-bad" aria-hidden />}{PRIORITY[visit.priority]}</span>;

/** Wide enough for the list and the file side by side. Below that, the file opens over the list. */
const WIDE = "(min-width: 1280px)";
const useWide = () => useSyncExternalStore((on) => { const m = matchMedia(WIDE); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, () => matchMedia(WIDE).matches, () => false);
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const weekday = (d: string) => new Date(`${d}T12:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

export default function Dispatch() {
  const wide = useWide();
  const [search, setSearch] = useState("");
  const packets = useApi<{ interventions: InterventionPacket[] } | InterventionPacket[]>("/api/interventions");
  const live = useApi<{ visits: Visit[] }>("/api/visits", 8000); // small and frequent: only the status changes
  const [branch, setBranch] = useState("");
  const [date, setDate] = useState("2026-12-01");
  const [state, setState] = useState<VisitStatus | "">("");
  const [onlyDoubt, setOnlyDoubt] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const status = new Map((live.data?.visits ?? []).map((v) => [v.id, v.status]));
  const all = (Array.isArray(packets.data) ? packets.data : packets.data?.interventions ?? []).map((v) => ({ ...v, status: status.get(v.id) ?? v.status }));
  const ready = all.length > 0;
  useEffect(() => { // link from Lundi: /regulation?visite=PLAN-…
    const id = new URLSearchParams(location.search).get("visite");
    if (!ready || !id) return;
    const v = all.find((x) => x.id === id);
    if (v) { setDate(v.date); setOpen(v.id); } else setProblem(`La visite ${id} n'existe pas dans le planning.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const dates = [...new Set(all.map((v) => v.date))].sort();
  const words = plain(search).split(/\s+/).filter(Boolean); // a search looks through every day
  const scope = all.filter((v) => (words.length ? words.every((w) => plain(`${v.id} ${v.customer.name} ${v.technician.name} ${machine(v)}`).includes(w)) : v.date === date) && (!branch || v.branch === branch));
  const states = [...new Set(scope.map((v) => v.status))];
  const rows = scope.filter((v) => (!onlyDoubt || doubt(v)) && (!state || v.status === state))
    .sort((a, b) => Number(doubt(b)) - Number(doubt(a)) || a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot) || a.id.localeCompare(b.id));
  const visit = all.find((v) => v.id === open) ?? (wide ? rows[0] : undefined); // side by side, the first file is already open
  const at = rows.findIndex((v) => v.id === visit?.id);
  const doubts = scope.filter(doubt).length;
  const show = (id: string | null) => { setOpen(id); setProblem(null); };
  /** A changed filter starts again from the top of the new list. */
  const filter = (change: () => void) => { change(); show(null); };

  async function decide(decision: Decision) {
    if (!visit) return;
    setOpen(visit.id); setBusy(true); setProblem(null);
    try { await call(`/api/interventions/${visit.id}/decision`, { decision }); live.reload(); }
    catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  const error = packets.error ?? live.error;
  const file = (v: InterventionPacket, close?: () => void) => <File visit={v} busy={busy} problem={open ? problem : null} decide={decide} close={close}
    prev={at > 0 ? () => show(rows[at - 1].id) : null} next={at >= 0 && at < rows.length - 1 ? () => show(rows[at + 1].id) : null} />;
  return <Page title="Interventions" lead="Préparer les visites avant le départ" intro="Chaque visite prévue est comparée à l'historique de Brévane, exporté le 1er décembre 2026.">
    {error && <Failure message={error} retry={() => { packets.reload(); live.reload(); }} />}
    {problem && !open && <Failure message={problem} />}
    {!ready && !error && <Loading label="Chargement des visites" rows={8} />}
    {ready && <>
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <Picker icon={Building2} label="Agence" value={branch} onChange={(x) => filter(() => { setBranch(x); setState(""); })}><option value="">Paris et Lyon</option><option>Paris</option><option>Lyon</option></Picker>
        <Picker icon={CalendarDays} label="Jour" value={date} disabled={words.length > 0} onChange={(x) => filter(() => { setDate(x); setState(""); })}>{dates.map((d) => <option key={d} value={d}>{weekday(d)}</option>)}</Picker>
        <Picker icon={ListFilter} label="État" value={state} onChange={(x) => filter(() => setState(x as VisitStatus | ""))}><option value="">Tous les états</option>{states.map((s) => <option key={s} value={s}>{statusText(s)}</option>)}</Picker>
        <Button aria-pressed={onlyDoubt} onClick={() => filter(() => setOnlyDoubt(!onlyDoubt))} className={cn("min-h-12 rounded-xl! max-sm:w-full", onlyDoubt && "border-warn! bg-warn-soft! text-warn-ink!")}><AlertTriangle className="size-4.5 text-warn" strokeWidth={1.75} aria-hidden />{doubts} à vérifier sur {scope.length} visites</Button>
        <label className="relative min-w-0 flex-1 basis-64 xl:ml-2"><Search className="pointer-events-none absolute top-3.5 left-4 size-5 text-mute" strokeWidth={1.75} aria-hidden /><input type="search" aria-label="Rechercher une intervention" placeholder="Rechercher : client, technicien, numéro…" className={cn(inputClass, "min-h-12 pl-12!")} value={search} onChange={(e) => filter(() => { setSearch(e.target.value); setState(""); })} /></label>
      </div>
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]"><div className="min-w-0">
      {!rows.length ? <Empty icon={SearchX} title="Aucune visite avec ces choix">Changez le jour, l'agence, l'état ou la recherche.</Empty> : <>
        <div className="glass hidden overflow-hidden rounded-3xl px-2 pt-2 md:block"><table className="w-full text-left text-sm">
          <caption className="sr-only">{words.length ? "Visites trouvées" : `Visites du ${day(date)}`}, les visites à vérifier en premier</caption>
          <thead className="border-b border-line text-mute"><tr>
            <th className="px-3 py-3 font-medium">Créneau</th><th className="px-3 py-3 font-medium">Client</th><th className="px-3 py-3 font-medium">Type</th><th className="px-3 py-3 font-medium">Technicien</th><th className="px-3 py-3 font-medium">Avant le départ</th></tr></thead>
          <tbody>{rows.map((v) => <tr key={v.id} onClick={() => show(v.id)} className={cn("group cursor-pointer border-b border-line align-top transition-colors last:border-0 hover:bg-accent-soft/50", wide && v.id === visit?.id && "bg-accent-soft shadow-[inset_4px_0_0_var(--color-accent)]")}>
            <td className="px-3 py-3.5 pl-4 whitespace-nowrap tabular-nums"><span className="font-medium">{hours(v.slot)}</span>{words.length > 0 && <span className="block">{short(v.date)}</span>}<span className="block text-xs text-mute">{v.id}</span></td>
            <td className="px-3 py-3.5"><button type="button" aria-current={wide && v.id === visit?.id ? "true" : undefined} className="rounded text-left text-[0.9375rem] leading-snug font-semibold tracking-[-0.01em] transition-colors group-hover:text-accent-ink" onClick={(e) => { e.stopPropagation(); show(v.id); }}>{v.customer.name}</button>
              <span className="block text-xs text-mute">{machine(v)}</span></td>
            <td className="px-3 py-3.5">{TYPE[v.type]}<span className="block text-xs text-mute"><Priority visit={v} /></span></td><td className="px-3 py-3.5">{v.technician.name}<span className="block text-xs text-mute">{v.branch}</span></td>
            <td className="px-3 py-3.5"><span className="grid justify-items-start gap-1"><Advice visit={v} /><span className="text-xs text-mute">{statusText(v.status)}</span></span></td></tr>)}</tbody></table></div>
        <ul className="grid gap-2 md:hidden">{rows.map((v) => <li key={v.id}><button type="button" onClick={() => show(v.id)} className={cn(cardClass, "grid w-full gap-2 p-4 text-left")}>
          <span className="flex items-center justify-between gap-2"><b className="font-semibold tabular-nums">{hours(v.slot)}</b><Advice visit={v} /></span>
          <span><span className="block font-medium">{v.customer.name}</span><span className="block text-sm text-mute">{TYPE[v.type]} · {machine(v)}</span></span>
          <span className="flex flex-wrap items-center justify-between gap-2 text-sm text-mute"><span>{v.branch} · {v.technician.name}</span><State status={v.status} /></span></button></li>)}</ul></>}
      </div>{wide && visit && <section aria-labelledby="visit-title" className="glass sticky top-4 flex h-[calc(100dvh-7.5rem)] min-h-[28rem] flex-col overflow-hidden rounded-3xl">{file(visit)}</section>}</div>
    </>}
    {!wide && visit && <Panel id={visit.id} close={() => show(null)}>{file(visit, () => show(null))}</Panel>}
  </Page>;
}

/** A filter: a real select with its icon. */
function Picker({ icon: Icon, label, value, onChange, disabled, children }: { icon: LucideIcon; label: string; value: string; onChange: (value: string) => void; disabled?: boolean; children: React.ReactNode }) {
  return <span className="relative max-sm:min-w-[calc(50%-0.4rem)] max-sm:flex-1"><Icon className="pointer-events-none absolute top-3.5 left-3.5 size-5 text-accent" strokeWidth={1.75} aria-hidden />
    <select aria-label={label} className={cn(inputClass, "min-h-12 pl-10.5! pr-8! font-medium sm:pr-10!")} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>{children}</select></span>;
}

/** Native dialog: focus stays inside, Escape closes it, and focus returns to the row. */
function Panel({ id, close, children }: { id: string; close: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.showModal(); box.current?.querySelector<HTMLElement>("#visit-title")?.focus(); document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; back?.focus?.(); };
  }, []);
  return <dialog ref={box} data-visit={id} aria-labelledby="visit-title" onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => e.target === e.currentTarget && close()}
    className="m-0 ml-auto h-dvh max-h-none w-full max-w-none bg-hover shadow-panel open:flex open:animate-slide sm:max-w-xl"><div className="flex min-h-0 w-full flex-col">{children}</div></dialog>;
}

/** The whole file of a visit: who, the three questions with their evidence, then the decision. */
function File({ visit, busy, problem, decide, close, prev, next }: { visit: InterventionPacket; busy: boolean; problem: string | null; decide: (d: Decision) => void; close?: () => void; prev: (() => void) | null; next: (() => void) | null }) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [visit.id]);
  return <>
    <header className="flex items-start gap-4 border-b border-line p-4 sm:gap-6 sm:px-6 sm:py-5"><Sphere name="interventions" eager className="w-16 shrink-0 sm:w-24" /><div className="min-w-0 flex-1 sm:border-l sm:border-line sm:pl-5">
      <h2 tabIndex={-1} id="visit-title" className="text-xl leading-tight font-semibold tracking-[-0.03em] outline-none sm:text-[1.625rem]">{visit.customer.name}</h2>
      <p className="mt-1 text-sm text-accent-ink">{visit.id} · {TYPE[visit.type]}</p><p className="text-sm text-mute"><span className="inline-block first-letter:uppercase">{day(visit.date)}</span>, {hours(visit.slot)} · {visit.technician.name}</p></div>
      <div className="-mt-1 -mr-2 flex shrink-0 max-sm:flex-col-reverse"><Button variant="ghost" size="icon" aria-label="Visite précédente" disabled={!prev} onClick={() => prev?.()}><ChevronLeft className="size-4" aria-hidden /></Button>
        <Button variant="ghost" size="icon" aria-label="Visite suivante" disabled={!next} onClick={() => next?.()}><ChevronRight className="size-4" aria-hidden /></Button>
        {close && <Button variant="ghost" size="icon" aria-label="Fermer" onClick={close}><X className="size-4" aria-hidden /></Button>}</div></header>
    <div ref={body} tabIndex={0} role="region" aria-label="Dossier de la visite" className="grid min-h-0 flex-1 content-start gap-8 overflow-y-auto p-4 focus-visible:-outline-offset-2 sm:px-6 sm:py-5"><Evidence key={visit.id} visit={visit} /></div>
    <footer className="grid gap-3 border-t border-line p-4 sm:px-6">{problem && <Failure message={problem} />}<Actions visit={visit} busy={busy} decide={decide} /></footer></>;
}

const RESULT: Record<string, string> = { resolu: "Intervention résolue", piece_a_commander: "Pièce à commander", non_resolu: "Panne non résolue", client_absent: "Client absent", annulee: "Intervention annulée", devis_a_faire: "Devis à faire" };
function past(h: InterventionPacket["history"][number]): Step {
  const other = h.note?.match(/^\[Autre machine : ([^\]]+)\]\s*(.*)$/s);
  return { key: h.sourceId, when: short(h.date), title: (h.result && RESULT[h.result]) ?? "Intervention", source: `Bon ${h.sourceId}`,
    text: <>{other && <span className="text-mute">Autre machine : {other[1]}. </span>}{other ? other[2] : h.note ?? "Sans note"}</>,
    tone: h.result === "resolu" ? "good" : "neutral" };
}

function Evidence({ visit }: { visit: InterventionPacket }) {
  const { necessity, parts, concerns } = visit.preflight, unsure = doubt(visit);
  const named = parts.reduce((text, p) => text.replace(`pièce ${p.ref}`, `pièce « ${p.label.trim()} »`).replace(`Pièce ${p.ref}`, `Pièce « ${p.label.trim()} »`), necessity.reason);
  const proof = visit.history.filter((h) => necessity.evidence.includes(h.sourceId)).sort((a, b) => a.date.localeCompare(b.date));
  const rest = visit.history.filter((h) => !proof.includes(h));
  const steps: Step[] = [...proof.map(past),
    // The service gives the invoice number, not its date: say so rather than guess one.
    ...necessity.evidence.filter((id) => id.startsWith("FA")).map((id): Step => ({ key: id, when: "date non précisée ici", title: "Intervention facturée", source: `Facture ${id}`, tone: "good" })),
    { key: "plan", when: short(visit.date), title: visit.status === "cancelled" ? "Visite annulée par la régulation" : unsure ? "Visite toujours au planning" : "Visite prévue", text: unsure && visit.status !== "cancelled" ? "Elle semble faire double emploi. À confirmer avec le client." : undefined, source: visit.id, tone: unsure ? "warn" : "brand" }];
  return <>
    <div className="grid gap-4"><div className="flex flex-wrap gap-1.5"><Advice visit={visit} /><State status={visit.status} /><Badge tone={visit.priority === "P1" ? "bad" : "neutral"}>{PRIORITY[visit.priority]}</Badge><Badge>{visit.branch}</Badge></div>
      <Facts items={[["Appareil", machine(visit)], ["Problème signalé", visit.problem && `« ${visit.problem} »`], ["Adresse", visit.customer.address], ["Contrat", visit.contract?.plan ?? "Aucun"]]} /></div>
    <Section title="La visite est-elle nécessaire ?" icon={Route}>
      <Notice tone={unsure ? "warn" : "good"} title={unsure ? doubtTitle(visit) : "Visite utile"}>{named}</Notice>
      {proof.length > 0 && <Timeline steps={steps} />}</Section>
    <Section title="Les pièces nécessaires sont-elles disponibles ?" icon={PackageSearch}>
      {!parts.length && <p className="text-sm text-mute">Aucune pièce à prévoir dans le dossier.</p>}
      {parts.map((p) => <div key={p.ref} className="overflow-hidden rounded-2xl border border-line bg-card text-sm"><div className="p-3"><p className="font-semibold">{p.label}</p><p className="text-xs text-mute">{p.ref}</p><p className="mt-1">{p.reason}</p></div>
        {p.stock.length ? <ul className="border-t border-line bg-hover">{p.stock.map((s) => <li key={s.place} className="flex justify-between gap-3 border-b border-line px-3 py-2 last:border-0"><span>{s.place}</span><span className="font-medium whitespace-nowrap tabular-nums">{s.qty} en stock</span></li>)}</ul>
          : <p className="border-t border-line bg-hover px-3 py-2 text-mute">Pas trouvée dans le stock enregistré</p>}</div>)}
      {parts.length > 0 && <Notice>Stock enregistré au 1er décembre, à confirmer sur place avant de partir.</Notice>}</Section>
    <Section title="Y a-t-il autre chose à vérifier ?" icon={SearchCheck}>
      {!concerns.length ? <p className="text-sm text-mute">Aucun autre point ouvert retrouvé dans l'historique.</p> : <>
        <ul className="grid gap-2">{concerns.map((c) => <li key={c.sourceId + c.text} className="rounded-2xl border border-line bg-card p-3.5 text-sm">{c.text}<p className="mt-1 text-xs text-mute">Noté le {short(c.date)}, {c.sourceId}</p></li>)}</ul>
        <p className="text-sm text-mute">Le technicien le voit sur sa fiche. Tout travail en plus demande l'accord du client.</p></>}</Section>
    {rest.length > 0 && <Disclosure label={`Reste de l'historique (${rest.length})`}><Timeline steps={rest.map(past)} /></Disclosure>}
  </>;
}

function Actions({ visit, busy, decide }: { visit: InterventionPacket; busy: boolean; decide: (d: Decision) => void }) {
  const unsure = doubt(visit);
  if (!OPEN.includes(visit.status)) return <Notice role="status">{STATUS[visit.status]}</Notice>;
  if (visit.status === "ready" || visit.status === "cancelled") return <>
    <Notice role="status" tone={visit.status === "ready" ? "good" : "bad"}>{visit.status === "ready" ? "Départ validé par la régulation." : "Visite annulée par la régulation."}</Notice>
    <Button busy={busy} onClick={() => decide("reopen")}>Revenir sur cette décision</Button></>;
  return <>
    {visit.status === "needs_review" && <Notice role="status" tone="warn" icon={PhoneCall}>Client à appeler avant le départ. Son numéro est dans votre logiciel, aucun appel n'est passé d'ici.</Notice>}
    <div className="flex flex-wrap gap-2">{unsure && visit.status !== "needs_review" && <Button variant="primary" className="min-h-12 flex-1 whitespace-nowrap" disabled={busy} onClick={() => decide("call")}><PhoneCall className="size-4" aria-hidden />Appeler le client d'abord</Button>}
      <Button variant={unsure ? "secondary" : "primary"} className="min-h-12 flex-1 whitespace-nowrap" disabled={busy} onClick={() => decide("go")}>Valider le départ</Button>
      <Button variant="danger" className="min-h-12 flex-1 whitespace-nowrap" disabled={busy} onClick={() => decide("cancel")}>Annuler la visite</Button></div>
    <p className="text-xs text-mute">Aucune visite n'est annulée automatiquement.</p></>;
}
