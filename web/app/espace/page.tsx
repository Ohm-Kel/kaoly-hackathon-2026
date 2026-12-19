"use client";
import { AlertTriangle, BellRing, CalendarPlus, Check, Copy, ExternalLink, KeyRound, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { SpaceView } from "@/lib/org";
import type { JobDoc } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { ClientForm, type Saved } from "@/lib/ui/ClientForm";
import { Badge, Button, cn, Disclosure, Failure, Field, inputClass, LEVEL_ICON, LEVEL_TONE, Loading, Notice, Page } from "@/lib/ui/kit";
import { JobCall } from "@/lib/ui/JobCall";
import { day, euros, OUTCOME } from "@/lib/ui/labels";
const panel = "glass grid min-w-0 content-start gap-5 rounded-3xl p-5 sm:p-8", heading = "text-2xl font-semibold tracking-[-0.03em] sm:text-3xl";
const TABS = { direction: "Direction", visites: "Régulation", technicien: "Technicien", bureau: "Bureau", clients: "Clients", equipe: "Équipe et tarifs", api: "API" };
type Tab = keyof typeof TABS;
const POSTS: Tab[] = ["direction", "visites", "technicien", "bureau"], SETUP: Tab[] = ["clients", "equipe", "api"];
const LEADS: Partial<Record<Tab, string>> = { direction: "Les chiffres et ce qui attend une décision", visites: "Vérifier que chaque trajet est utile", technicien: "Ses visites et son compte rendu", bureau: "Factures et devis à valider" };
const DOC = { facture: "Facture", devis: "Devis" }, STATE = { pending: "À valider", approved: "Validé", rejected: "Refusé" }, ANSWER = { accepted: "Accepté par le client", declined: "Refusé par le client" };
const TONE = { pending: "warn", approved: "good", rejected: "bad" } as const;
const amount = (s: string) => Number(s.replace(",", ".").replace(/\s/g, ""));
type Act = <T>(what: string, body: unknown) => Promise<T>;

export default function Workspace() {
  const { data, error, reload } = useApi<SpaceView>("/api/espace", 5000);
  const [tab, setTab] = useState<Tab | null>(null);
  const act: Act = async <T,>(what: string, body: unknown) => { const r = await call<T>("/api/espace", { do: what, with: body }); reload(); return r; };
  const docs = data?.jobs.flatMap((j) => j.docs) ?? [];
  const steps: [string, boolean, Tab][] = data ? [["Ajouter un client", data.clients.length > 0, "clients"], ["Ajouter un technicien", data.techs.length > 0, "equipe"], ["Planifier une visite", data.jobs.length > 0, "visites"],
    ["Recevoir le compte rendu", data.jobs.some((j) => j.report), "technicien"], ["Valider la facture", docs.some((d) => d.status === "approved"), "bureau"]] : [];
  const next = steps.findIndex(([, ok]) => !ok), now = tab ?? (next >= 0 ? steps[next][2] : "direction");
  return <Page stacked title={data?.company.name ?? "Votre espace"} lead={LEADS[now] ?? "De la visite à la facture"}>
    {error && <Failure message={error} retry={reload} />}{!data && !error && <Loading label="Chargement de l'espace" />}
    {data && <>
      {next >= 0 && <ol aria-label="Pour commencer" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{steps.map(([label, ok, to], i) => <li key={label}><button type="button" onClick={() => setTab(to)} aria-current={i === next ? "step" : undefined} className={cn("flex min-h-13 w-full items-center gap-3 rounded-2xl border px-4 py-2.5 text-left text-sm font-medium", ok ? "border-good/20 bg-good-soft text-good-ink" : i === next ? "border-accent bg-card" : "border-line bg-card/60 text-mute")}>
        {ok ? <Check className="size-5 shrink-0" aria-label="Fait" /> : <span className="grid size-6 shrink-0 place-items-center rounded-full border border-current text-xs tabular-nums">{i + 1}</span>}{label}</button></li>)}</ol>}
      <nav aria-label="Rubriques" className="flex flex-wrap items-center gap-x-8 gap-y-3">{[POSTS, SETUP].map((group, i) => <div key={i} role="group" aria-label={i ? "Réglages" : "Postes"} className="flex flex-wrap gap-2">{group.map((t) => <Button key={t} aria-pressed={now === t} variant={now === t ? "primary" : i ? "ghost" : "secondary"} className="min-h-11 rounded-full!" onClick={() => setTab(t)}>{TABS[t]}</Button>)}</div>)}</nav>
      {(now === "direction" || now === "bureau") && <Remind data={data} act={act} />}
      {now === "direction" && <Boss data={data} go={setTab} />}
      {now === "technicien" && <TechnicianPost data={data} reload={reload} go={setTab} />}
      {now === "bureau" && <Office data={data} act={act} go={setTab} />}
      {now === "visites" && <Visits data={data} act={act} go={setTab} />}
      {now === "clients" && <section aria-labelledby="clients" className={panel}><h2 id="clients" className={heading}>Clients</h2><ClientForm sites={data.company.sites} file save={(body) => act<Saved>("clients", body)} />
        {data.clients.length > 0 && <ul className="divide-y divide-line border-y border-line">{data.clients.map((c) => <li key={c.ref} className="py-3 wrap-anywhere"><b className="font-semibold">{c.name}</b><p className="text-sm text-mute">{[c.ref, c.site, c.email, c.phone, c.address].filter(Boolean).join(" · ")}</p></li>)}</ul>}</section>}
      {now === "equipe" && <><Team data={data} act={act} /><Rates data={data} act={act} /></>}
      {now === "api" && <Api data={data} act={act} />}</>}
  </Page>;
}

/** What the head of the company looks at first. Every figure is counted from the company's own visits. */
function Boss({ data, go }: { data: SpaceView; go: (t: Tab) => void }) {
  const today = new Date().toLocaleDateString("sv-SE"), docs = data.jobs.flatMap((j) => j.docs.map((d) => ({ ...d, job: j })));
  const sum = (key: JobDoc["key"], status: JobDoc["status"]) => docs.filter((d) => d.key === key && d.status === status).reduce((t, d) => t + (d.totalHT ?? 0), 0);
  const waiting = docs.filter((d) => d.status === "pending"), late = data.jobs.filter((j) => !j.report && j.date < today), doubtful = data.jobs.filter((j) => !j.report && j.advice.needed === "to_check");
  const figures: [string, string, string, Tab][] = [["Facturé", euros(sum("facture", "approved")), "factures validées, HT", "bureau"], ["À valider", String(waiting.length), `${euros(sum("facture", "pending"))} HT de factures en attente`, "bureau"],
    ["Comptes rendus en retard", String(late.length), "visites passées, pas encore facturables", "technicien"], ["Trajets à vérifier", String(doubtful.length), "même travail déjà fait chez ce client", "visites"]];
  return <><section aria-label="Chiffres" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{figures.map(([label, value, what, to]) => <button key={label} type="button" onClick={() => go(to)} className="glass grid content-start gap-1 rounded-3xl p-5 text-left sm:p-6"><span className="font-medium">{label}</span><span className="text-4xl font-semibold tracking-[-0.04em] tabular-nums">{value}</span><span className="text-sm text-mute">{what}</span></button>)}</section>
    <section aria-labelledby="team-work" className={panel}><h2 id="team-work" className={heading}>L'équipe</h2>{data.techs.length ? <ul className="divide-y divide-line border-y border-line">{data.techs.map((t) => { const own = data.jobs.filter((j) => j.techRef === t.ref), told = own.filter((j) => j.report), paid = own.flatMap((j) => j.docs).filter((d) => d.key === "facture" && d.status === "approved").reduce((s, d) => s + (d.totalHT ?? 0), 0);
      return <li key={t.ref} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3"><b className="font-semibold">{t.name}</b><span className="text-sm text-mute tabular-nums">{own.length} visite{own.length > 1 ? "s" : ""}, {told.length} compte{told.length > 1 ? "s" : ""} rendu{told.length > 1 ? "s" : ""}, {euros(paid)} HT facturés</span></li>; })}</ul> : <div><Button variant="primary" onClick={() => go("equipe")}>Ajouter un technicien</Button></div>}</section></>;
}
/** Pick a name, see that person's visits, and live their day: arrive, be called, tell the visit. */
function TechnicianPost({ data, reload, go }: { data: SpaceView; reload: () => void; go: (t: Tab) => void }) {
  const [tech, setTech] = useState<string | null>(data.techs.length === 1 ? data.techs[0].ref : null), [open, setOpen] = useState<string | null>(null);
  const me = data.techs.find((t) => t.ref === tech), mine = data.jobs.filter((j) => j.techRef === tech).sort((a, b) => Number(!!a.report) - Number(!!b.report) || a.date.localeCompare(b.date)), job = mine.find((j) => j.ref === open);
  if (!data.techs.length) return <section className={panel}><h2 className={heading}>Aucun technicien</h2><div><Button variant="primary" onClick={() => go("equipe")}>Ajouter un technicien</Button></div></section>;
  return <><section aria-labelledby="who" className={panel}><h2 id="who" className={heading}>Qui êtes-vous ?</h2><div className="flex flex-wrap gap-2">{data.techs.map((t) => <Button key={t.ref} size="touch" aria-pressed={tech === t.ref} variant={tech === t.ref ? "primary" : "secondary"} onClick={() => { setTech(t.ref); setOpen(null); }}>{t.name}</Button>)}</div></section>
    {me && !job && <section aria-label={`Visites de ${me.name}`} className="grid gap-3">{mine.length ? mine.map((j) => <button type="button" key={j.ref} onClick={() => setOpen(j.ref)} className="glass flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5 text-left"><span className="min-w-0 wrap-anywhere"><b className="text-xl font-semibold tracking-[-0.025em]">{j.client}</b><span className="block text-mute">{j.subject}. {day(j.date)}{j.slot && `, ${j.slot}`}</span></span><Badge tone={j.report ? "good" : "neutral"}>{j.report ? "Compte rendu envoyé" : "À faire"}</Badge></button>)
      : <div className={panel}><p>Aucune visite pour {me.name}.</p><div><Button variant="primary" onClick={() => go("visites")}>Planifier une visite</Button></div></div>}</section>}
    {job && <section aria-label={`Visite chez ${job.client}`} className={cn(panel, "mx-auto w-full max-w-xl")}><div><Button variant="ghost" className="-ml-3" onClick={() => setOpen(null)}>Toutes ses visites</Button><h2 className={heading}>{job.client}</h2><p className="mt-1 text-mute">{job.subject}. {day(job.date)}{job.slot && `, ${job.slot}`}</p>{job.problem && <p className="mt-2">« {job.problem} »</p>}</div>
      <JobCall key={job.ref} token={job.reportLink.split("/").pop()!} items={data.company.items} initial={job.report} locked={job.docs.some((d) => d.status === "approved")} onSent={reload} /></section>}</>;
}
/** The documents to approve, each with the technician's own words. */
function Office({ data, act, go }: { data: SpaceView; act: Act; go: (t: Tab) => void }) {
  const ready = data.jobs.filter((j) => j.docs.length).sort((a, b) => Number(b.docs.some((d) => d.status === "pending")) - Number(a.docs.some((d) => d.status === "pending")));
  if (!ready.length) return <section className={panel}><h2 className={heading}>Rien à valider</h2><p className="text-mute">Une facture arrive ici dès qu'un technicien a raconté sa visite.</p><div><Button variant="primary" onClick={() => go("technicien")}>Voir les techniciens</Button></div></section>;
  return <>{ready.map((j) => <section key={j.ref} aria-label={`Documents de ${j.client}`} className={panel}><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 wrap-anywhere"><h2 className={heading}>{j.client}</h2><p className="mt-1 text-mute">{j.subject}. {day(j.date)}, {j.tech}</p></div>{j.report && <Badge tone={j.report.outcome === "repaired" ? "good" : "warn"}>{OUTCOME[j.report.outcome]}</Badge>}</div>
    {j.report?.transcript?.length ? <Disclosure label="La conversation"><ol className="grid gap-2 text-sm">{j.report.transcript.map((m, i) => <li key={i} className={cn("max-w-[88%] rounded-2xl px-3.5 py-2 whitespace-pre-line wrap-anywhere", m.role === "assistant" ? "justify-self-start border border-line bg-card" : "justify-self-end bg-accent-soft")}><span className="sr-only">{m.role === "assistant" ? "Assistant : " : "Technicien : "}</span>{m.text}</li>)}</ol></Disclosure> : j.report?.text && <p className="wrap-anywhere">« {j.report.text} »</p>}
    <div className="grid items-start gap-5 lg:grid-cols-2">{j.docs.map((d) => <Doc key={d.key} visit={j.ref} doc={d} link={j.clientLinks[d.key]} act={act} />)}</div></section>)}</>;
}

/** What nobody has handled yet. A reminder leaves by itself every weekday morning, or now. */
function Remind({ data, act }: { data: SpaceView; act: Act }) {
  const { busy, problem, run } = useWork(), [told, setTold] = useState<string | null>(null);
  const today = new Date().toLocaleDateString("sv-SE"), docs = data.jobs.flatMap((j) => j.docs).filter((d) => d.status === "pending").length, late = data.jobs.filter((j) => !j.report && j.date < today).length;
  if (!docs && !late) return null;
  const what = [docs && `${docs} document${docs > 1 ? "s" : ""} à valider`, late && `${late} compte${late > 1 ? "s" : ""} rendu${late > 1 ? "s" : ""} en retard`].filter(Boolean).join(" et ");
  return <section aria-label="Rappels" className="glass flex flex-wrap items-center gap-x-6 gap-y-3 rounded-3xl px-5 py-4 sm:px-8"><div className="min-w-0 flex-1 basis-64"><p className="font-semibold">{what}</p><p role="status" className="text-sm text-mute">{problem ?? told ?? "Sans décision, un rappel part au bureau après un jour, puis à la direction après deux."}</p></div>
    <Button busy={busy} onClick={() => run(async () => { setTold(null); const r = await act<{ office: number; direction: number }>("remind", {}); setTold(`Rappel envoyé ${[r.office && "au bureau", r.direction && "à la direction"].filter(Boolean).join(" et ")}.`); })}><BellRing className="size-4" aria-hidden />Envoyer un rappel</Button></section>;
}
function useWork() {
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null);
  return { busy, problem, run: async (work: () => Promise<void>) => { setBusy(true); setProblem(null); try { await work(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); } } };
}
function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "done" | "no">("idle");
  return <Button onClick={() => navigator.clipboard.writeText(text).then(() => setState("done"), () => setState("no"))}>{state === "done" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{state === "done" ? "Copié" : state === "no" ? "Copie impossible" : label}</Button>;
}

/** The dispatcher plans and sees what happened; the documents are in the office. */
function Visits({ data, act, go }: { data: SpaceView; act: Act; go: (t: Tab) => void }) {
  const { busy, problem, run } = useWork();
  const empty = { client: "", technician: "", date: new Date().toLocaleDateString("sv-SE"), slot: "", subject: "", problem: "" };
  const [f, setF] = useState(empty);
  const on = (key: keyof typeof f) => ({ className: inputClass, value: f[key], onChange: (e: { target: { value: string } }) => setF({ ...f, [key]: e.target.value }) });
  const missing = !data.clients.length ? "clients" : !data.techs.length ? "equipe" : null;
  return <><section aria-labelledby="plan" className={panel}><h2 id="plan" className={heading}>Planifier une visite</h2>
    {missing ? <div><p className="mb-3 text-mute">Il faut d'abord {missing === "clients" ? "un client" : "un technicien"}.</p><Button variant="primary" onClick={() => go(missing)}>{missing === "clients" ? "Ajouter un client" : "Ajouter un technicien"}</Button></div>
      : <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await act("visit", f); setF(empty); }); }}><div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Client"><select required {...on("client")}><option value="">Choisir</option>{data.clients.map((c) => <option key={c.ref} value={c.ref}>{c.name}</option>)}</select></Field>
        <Field label="Technicien"><select required {...on("technician")}><option value="">Choisir</option>{data.techs.map((t) => <option key={t.ref} value={t.ref}>{t.name}</option>)}</select></Field>
        <Field label="Travail à faire"><input required maxLength={120} placeholder="Réparer la chaudière" {...on("subject")} /></Field>
        <Field label="Jour"><input type="date" required {...on("date")} /></Field>
        <Field label="Heure"><input maxLength={20} placeholder="9 h à 11 h" {...on("slot")} /></Field>
        <Field label="Problème signalé"><input maxLength={400} {...on("problem")} /></Field></div>
        {problem && <Failure message={problem} />}<div><Button type="submit" variant="primary" busy={busy}><CalendarPlus className="size-4" aria-hidden />Planifier</Button></div></form>}</section>
    {data.jobs.map((j) => <section key={j.ref} aria-label={`Visite chez ${j.client}`} className={panel}><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 wrap-anywhere"><h2 className={heading}>{j.client}</h2><p className="mt-1 text-mute">{j.subject}. {day(j.date)}{j.slot && `, ${j.slot}`}, {j.tech}</p></div>
      {j.report ? <Badge tone={j.report.outcome === "repaired" ? "good" : "warn"}>{OUTCOME[j.report.outcome]}</Badge> : <Badge>Attend le compte rendu</Badge>}</div>
      {!j.report && (j.advice.needed === "to_check" ? <Notice tone="warn" icon={AlertTriangle} title="Cette visite a peut-être déjà été faite">{j.advice.reason}</Notice> : <p className="text-sm text-good-ink">Visite utile. {j.advice.reason}</p>)}
      {j.report?.text && <p className="wrap-anywhere">« {j.report.text} »</p>}
      {j.docs.length > 0 && <div><Button onClick={() => go("bureau")}>Voir {j.docs.length > 1 ? "les documents" : "le document"} au bureau</Button></div>}
      {!j.docs.some((d) => d.status === "approved") && <div className="grid gap-2"><p className="text-sm text-mute">{j.report ? "Une erreur ? Le compte rendu peut encore être corrigé." : `Envoyez ce lien à ${j.tech} : il ouvre cette visite, sans compte.`}</p><div className="flex flex-wrap gap-2"><CopyButton text={`${location.origin}${j.reportLink}`} label="Copier le lien du technicien" /><a href={j.reportLink} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 px-2 text-sm font-medium underline underline-offset-2"><ExternalLink className="size-4" aria-hidden />Ouvrir le compte rendu</a></div></div>}</section>)}</>;
}
function Doc({ visit, doc, link, act }: { visit: string; doc: JobDoc; link?: string; act: Act }) {
  const { busy, problem, run } = useWork(), [price, setPrice] = useState("");
  const typed = doc.key === "devis" && doc.status === "pending", value = amount(price);
  const decide = (decision: "approved" | "rejected") => run(async () => { await act("decide", { visit, key: doc.key, decision, ...(typed && value > 0 ? { totalHT: value } : {}) }); });
  return <article className="grid min-w-0 gap-4 rounded-2xl border border-line bg-card p-4 sm:p-5"><header className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{DOC[doc.key]}</h3><p className="text-2xl font-semibold tracking-[-0.03em] tabular-nums">{doc.totalHT === null ? "Prix à saisir" : `${euros(doc.totalHT)} HT`}</p></div><Badge tone={TONE[doc.status]}>{doc.clientAnswer ? ANSWER[doc.clientAnswer] : STATE[doc.status]}</Badge></header>
    <ul className="divide-y divide-line border-y border-line text-sm">{doc.lines.map((l, i) => <li key={i} className="flex justify-between gap-4 py-2.5"><span className="min-w-0 wrap-anywhere">{l.label}<span className="block text-mute">{l.detail}</span></span>{doc.totalHT !== null && <span className="whitespace-nowrap tabular-nums">{euros(l.amount)}</span>}</li>)}</ul>
    {doc.status === "pending" && doc.checks.map((c) => { const Icon = LEVEL_ICON[c.level]; return <Notice key={c.text} tone={LEVEL_TONE[c.level]} icon={Icon}>{c.text}</Notice>; })}
    {typed && <Field label="Prix du devis, en euros HT"><input className={inputClass} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>}
    {problem && <Failure message={problem} />}
    {doc.status === "pending" && <div className="flex flex-wrap gap-2"><Button variant="primary" busy={busy} disabled={typed && !(value > 0)} onClick={() => decide("approved")}><Check className="size-4" aria-hidden />Valider et envoyer au client</Button><Button variant="danger" disabled={busy} onClick={() => decide("rejected")}><X className="size-4" aria-hidden />Refuser</Button></div>}
    {link && <div className="grid gap-2"><p className="text-sm text-mute">Pendant l'essai, l'e-mail du client arrive dans une boîte de démonstration. Vous pouvez lui donner ce lien.</p><div className="flex flex-wrap gap-2"><CopyButton text={`${location.origin}${link}`} label="Copier le lien du client" /><a className="inline-flex min-h-10 items-center px-2 text-sm font-medium underline underline-offset-2" href={link} target="_blank" rel="noreferrer">Voir ce que reçoit le client</a></div></div>}</article>;
}

function Team({ data, act }: { data: SpaceView; act: Act }) {
  const { busy, problem, run } = useWork(), sites = data.company.sites;
  const [f, setF] = useState({ name: "", phone: "", site: sites[0] });
  return <section aria-labelledby="team" className={panel}><h2 id="team" className={heading}>Techniciens</h2>
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await act("technician", f); setF({ name: "", phone: "", site: sites[0] }); }); }}><div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Nom du technicien"><input className={inputClass} required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Téléphone" hint="Pour l'appel automatique, que nous activons à la signature"><input className={inputClass} type="tel" maxLength={30} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
      {sites.length > 1 && <Field label="Agence"><select className={inputClass} value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })}>{sites.map((s) => <option key={s}>{s}</option>)}</select></Field>}</div>
      {problem && <Failure message={problem} />}<div><Button type="submit" variant="primary" busy={busy} disabled={!f.name.trim()}>Ajouter le technicien</Button></div></form>
    {data.techs.length > 0 && <ul className="divide-y divide-line border-y border-line">{data.techs.map((t) => <li key={t.ref} className="py-3"><b className="font-semibold">{t.name}</b><p className="text-sm text-mute">{[t.ref, t.site, t.phone].filter(Boolean).join(" · ")}</p></li>)}</ul>}</section>;
}
function Rates({ data, act }: { data: SpaceView; act: Act }) {
  const { busy, problem, run } = useWork(), c = data.company;
  const [f, setF] = useState({ ceo: c.ceo, office: c.office, hour: String(c.hour).replace(".", ","), travel: String(c.travel).replace(".", ",") });
  const [items, setItems] = useState(c.items.map((i) => ({ label: i.label, price: String(i.price).replace(".", ",") })));
  const [saved, setSaved] = useState(false);
  const on = (key: keyof typeof f) => ({ className: inputClass, required: true, value: f[key], onChange: (e: { target: { value: string } }) => { setF({ ...f, [key]: e.target.value }); setSaved(false); } });
  const edit = (next: typeof items) => { setItems(next); setSaved(false); };
  return <section aria-labelledby="rates" className={panel}><div><h2 id="rates" className={heading}>Tarifs et contacts</h2><p className="mt-1 text-mute">Les factures suivent ces prix : une heure au minimum, puis chaque demi-heure commencée. Les factures déjà préparées ne changent pas.</p></div>
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await act("settings", { ceo: f.ceo, office: f.office, hour: amount(f.hour), travel: amount(f.travel), items: items.filter((i) => i.label.trim()).map((i) => ({ label: i.label, price: amount(i.price) })) }); setSaved(true); }); }}>
      <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4"><Field label="Heure de travail, en euros HT"><input inputMode="decimal" {...on("hour")} /></Field><Field label="Déplacement, en euros HT"><input inputMode="decimal" {...on("travel")} /></Field><Field label="E-mail de la direction"><input type="email" {...on("ceo")} /></Field><Field label="E-mail du bureau"><input type="email" {...on("office")} /></Field></div>
      <div className="grid gap-2"><p className="text-sm font-medium">Pièces et fournitures</p>{items.map((i, n) => <div key={n} className="grid grid-cols-[1fr_7rem_auto] gap-2"><input className={inputClass} aria-label={`Nom de la fourniture ${n + 1}`} placeholder="Vanne de gaz" maxLength={80} value={i.label} onChange={(e) => edit(items.map((x, k) => k === n ? { ...x, label: e.target.value } : x))} /><input className={inputClass} inputMode="decimal" aria-label={`Prix HT de la fourniture ${n + 1}`} placeholder="Prix HT" value={i.price} onChange={(e) => edit(items.map((x, k) => k === n ? { ...x, price: e.target.value } : x))} /><Button variant="ghost" size="icon" aria-label={`Retirer la fourniture ${n + 1}`} onClick={() => edit(items.filter((_, k) => k !== n))}><Trash2 className="size-4" aria-hidden /></Button></div>)}
        <div><Button disabled={items.length >= 60} onClick={() => edit([...items, { label: "", price: "" }])}>Ajouter une fourniture</Button></div></div>
      {problem && <Failure message={problem} />}<div className="flex items-center gap-3"><Button type="submit" variant="primary" busy={busy}>Enregistrer</Button>{saved && <p role="status" className="text-sm text-good-ink">Enregistré.</p>}</div></form></section>;
}

const ROUTES: [string, string, string][] = [["POST", "/api/v1/clients", "Envoyer un client, ou jusqu'à 100 à la fois"], ["POST", "/api/v1/visits/check", "Ce travail a-t-il déjà été fait ?"], ["POST", "/api/v1/visits", "Planifier une visite"], ["GET", "/api/v1/visits", "Lire les visites, avec le lien du technicien"],
  ["POST", "/api/v1/reports", "Envoyer un compte rendu depuis votre application mobile"], ["GET", "/api/v1/documents", "Récupérer les factures et devis validés"]];
function Api({ data, act }: { data: SpaceView; act: Act }) {
  const { busy, problem, run } = useWork(), [name, setName] = useState(""), [fresh, setFresh] = useState<{ key: string; name: string } | null>(null);
  const [answer, setAnswer] = useState<{ status: number; text: string } | null>(null);
  const example = JSON.stringify({ id: "CLIENT-001", name: "Épicerie du Port", email: "contact@example.com" }, null, 2), [body, setBody] = useState(example);
  return <section aria-labelledby="api" className={panel}><div><h2 id="api" className={heading}>Brancher vos logiciels</h2><p className="mt-1 text-mute">Une clé par logiciel : votre planning, votre application mobile, votre comptabilité. Elle n'ouvre que les données de {data.company.name}.</p></div>
    <div className="grid min-w-0 gap-8 lg:grid-cols-2 lg:gap-12"><div className="grid min-w-0 content-start gap-4">
      <form className="grid grid-cols-[1fr_auto] items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { setFresh(await act<{ key: string; name: string }>("key", { name })); setName(""); }); }}><Field label="Nom du logiciel"><input className={inputClass} maxLength={60} placeholder="Application mobile" value={name} onChange={(e) => setName(e.target.value)} /></Field><Button type="submit" variant="primary" className="min-h-11" busy={busy} disabled={!name.trim()}><KeyRound className="size-4" aria-hidden />Créer une clé</Button></form>
      {problem && <Failure message={problem} />}
      {fresh && <Notice tone="good" role="status" title={`Clé créée pour ${fresh.name}`}><p>Copiez-la maintenant : elle ne sera plus affichée.</p><p className="my-2 rounded-lg bg-card p-2.5 font-mono text-xs text-ink">{fresh.key}</p><CopyButton key={fresh.key} text={fresh.key} label="Copier" /></Notice>}
      {data.keys.length > 0 && <ul className="divide-y divide-line border-y border-line">{data.keys.map((k) => <li key={k.id} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1 wrap-anywhere"><b className="font-medium">{k.name}</b><span className="block text-sm text-mute">se termine par {k.hint}</span></span><Button variant="ghost" size="icon" disabled={busy} aria-label={`Supprimer la clé ${k.name}`} onClick={() => run(async () => { await act("revoke", { id: k.id }); setFresh(null); })}><Trash2 className="size-4" aria-hidden /></Button></li>)}</ul>}
      <ul className="grid gap-3 text-sm">{ROUTES.map(([m, path, what]) => <li key={m + path}><code className="font-mono text-xs font-semibold wrap-anywhere">{m} {path}</code><span className="block text-mute">{what}</span></li>)}</ul>
      <p className="text-sm">À chaque demande, votre logiciel envoie la clé ainsi : <code className="font-mono text-xs wrap-anywhere">Authorization: Bearer VOTRE_CLE</code>. Gardez-la sur votre serveur, jamais dans une page web.</p>
      <div><h3 className="text-lg font-semibold tracking-[-0.02em]">Pour la comptabilité</h3><p className="mt-1 text-sm">Les factures et devis validés, dans un fichier CSV : il s'ouvre dans Excel et peut s'importer dans Sage ou EBP. Votre logiciel peut aussi le prendre seul : <code className="font-mono text-xs wrap-anywhere">/api/v1/documents?format=csv</code></p><a className="mt-1 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href="/api/espace/export" download>Télécharger les documents validés</a></div></div>
    <div className="grid min-w-0 content-start gap-4"><h3 className="text-lg font-semibold tracking-[-0.02em]">Essayer : envoyer un client</h3>
      <Field label="Ce que votre logiciel envoie"><textarea className={`${inputClass} py-2.5 font-mono sm:text-xs!`} rows={6} spellCheck={false} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
      <div className="flex flex-wrap items-center gap-3"><Button variant="primary" busy={busy} disabled={!fresh} onClick={() => run(async () => { const res = await fetch("/api/v1/clients", { method: "POST", headers: { authorization: `Bearer ${fresh!.key}`, "content-type": "application/json" }, body }); setAnswer({ status: res.status, text: JSON.stringify(await res.json(), null, 2) }); })}>Envoyer</Button>{!fresh && <p className="text-sm text-mute">Créez d'abord une clé.</p>}</div>
      {answer && <div role="status" className="grid min-w-0 gap-2"><Badge tone={answer.status < 300 ? "good" : "bad"}>Réponse {answer.status}</Badge><pre tabIndex={0} aria-label="Réponse de l'API" className="max-h-80 overflow-auto rounded-xl border border-line bg-card p-3 font-mono text-xs whitespace-pre-wrap wrap-anywhere">{answer.text}</pre></div>}</div></div></section>;
}
