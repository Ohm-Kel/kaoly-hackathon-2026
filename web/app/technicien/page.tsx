"use client";
import { ArrowLeft, Check, ChevronRight, Clock, FileText, MapPin, MapPinCheck, Mic, Package, PencilLine, Phone, PhoneCall, PhoneIncoming, Refrigerator, ShieldCheck, TriangleAlert, Wrench, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { Draft, FollowUp, Report, Visit } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { AutoCallSwitch, justEnded, useAutoCall } from "@/lib/ui/AutoCall";
import { CallScreen } from "@/lib/ui/CallScreen";
import { Badge, Button, cardClass, cn, Dot, Empty, Failure, Field, IconTile, inputClass, Loading, Notice, statusText, statusTone, type Tone } from "@/lib/ui/kit";
import { day, TYPE } from "@/lib/ui/labels";
import { Mark } from "@/lib/ui/Nav";
import { PhoneScreen } from "@/lib/ui/PhoneScreen";
import { ReportForm } from "@/lib/ui/ReportForm";
import { Sphere } from "@/lib/ui/Sphere";
import { Waves } from "@/lib/ui/VoiceOrb";
import { useSession } from "@/lib/ui/session";
import { ring, unlockVoice } from "@/lib/ui/voice";

const DEMO_WAIT = 2000; // milliseconds
export default function Technician() {
  const { data, error, reload } = useApi<{ snapshotDate: string; visits: Visit[]; reported: string[] }>("/api/visits");
  const catalogue = useApi<{ parts: { ref: string; label: string }[] }>("/api/catalogue").data?.parts ?? [];
  const me = useSession(), tech = me?.technicianId ?? "";
  const [time, setTime] = useState("08:00"); // demonstration clock, always shown as such
  const [typed, setTyped] = useState("08:00"); // being typed: 15:35 passes through other times, and none of them may ring
  const goTo = (t: string) => { if (!t) return; setTyped(t); setTime(t); setCalm(false); setNotice(null); };
  const [open, setOpen] = useState<string | null>(null);
  const [mode, setMode] = useState<"call" | "form" | "phone" | null>(null);
  const [started, setStarted] = useState<Report | null>(null); // what the call already collected, if they switch to the form
  const reporting = mode !== null;
  const [calm, setCalm] = useState(false);
  const [autoCode, setAutoCode] = useAutoCall();
  const line = useApi<{ available: boolean; open: boolean }>("/api/calls").data, phone = line?.available, free = line?.open === true;
  const dialCode = autoCode ?? (free ? "" : null); // null: the code must be typed first
  const [auto, setAuto] = useState(false); // this phone call was started by the assistant, not by a button
  const [ringing, setRinging] = useState<FollowUp | null>(null);
  const [onSite, setOnSite] = useState<FollowUp[]>([]);
  const [marks, setMarks] = useState(0); // arrivals given or taken back, so the list is read again
  const [marking, setMarking] = useState(false);
  const [soon, setSoon] = useState<FollowUp | null>(null); // on site: the call of this visit is coming
  const [notice, setNotice] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const today = data?.snapshotDate ?? "";
  const mine = (data?.visits ?? []).filter((v) => v.date === today).sort((a, b) => a.slot.localeCompare(b.slot));
  const visit = mine.find((v) => v.id === open);
  const reported = new Set(data?.reported ?? []), left = mine.filter((v) => !reported.has(v.id) && v.status !== "completed" && v.status !== "cancelled");
  const next = left.find((v) => v.slot.split("-")[1] >= time) ?? left.at(-1); // the visit under way or to come, otherwise the last one without a report

  useEffect(() => {
    if (!tech || !today || reporting || ringing || calm || soon) return;
    let live = true;
    call<{ followUps: FollowUp[]; onSite: FollowUp[] }>(`/api/follow-ups?now=${today}T${time}&technician=${tech}`)
      .then((r) => {
        if (!live) return;
        setOnSite(r.onSite);
        const next = r.followUps[0];
        if (!next) return;
        if (autoCode && (next.retry || justEnded(next.dueAt, `${today}T${time}`))) { setAuto(true); setOpen(next.visitId); setMode("phone"); setNotice(null); setSent(false); }
        else setRinging(next);
      }, (e) => live && setNotice(e.message));
    return () => { live = false; };
  }, [tech, today, time, reporting, ringing, calm, data, autoCode, marks, soon]);
  useEffect(() => { // after a report or a missed call, leave twenty seconds to read the message before the next call
    if (!calm) return;
    const t = setTimeout(() => setCalm(false), 20000);
    return () => clearTimeout(t);
  }, [calm]);

  useEffect(() => (ringing ? ring() : undefined), [ringing]);
  const [brief, setBrief] = useState<string[] | null>(null);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [briefTry, setBriefTry] = useState(0);
  const opened = visit?.id ?? next?.id;
  useEffect(() => {
    setBrief(null); setBriefError(null);
    if (!opened) return;
    let live = true;
    // The first two lines repeat the card above: keep the notes, the likely parts and the points to check.
    call<{ brief: string }>("/api/brief", { visitId: opened }).then((r) => { const rest = r.brief.split("\n").slice(2); if (live && rest.length) setBrief(rest); }, (e) => live && setBriefError((e as Error).message));
    return () => { live = false; };
  }, [opened, briefTry]);

  async function arrive(v: Visit, here = true) {
    const start = v.slot.split("-")[0], at = here ? `${today}T${time > start ? time : start}` : null;
    setMarking(true); setNotice(null); setSoon(null); setSent(false); setOpen(v.id); setMode(null); unlockVoice();
    try { const r = await call<{ followUp?: FollowUp }>("/api/follow-ups", { visitId: v.id, arrivedAt: at }); setSoon(r.followUp ?? null); setCalm(false); setMarks((n) => n + 1); } catch (e) { setNotice((e as Error).message); } finally { setMarking(false); }
  }
  useEffect(() => { // demonstration: the hours on site pass in two seconds, then the assistant calls about this visit
    if (!soon || soon.visitId !== open || reporting) return;
    const t = setTimeout(() => {
      const at = soon.dueAt.slice(11); setTime(at); setTyped(at); setSoon(null); setMarks((n) => n + 1);
      if (dialCode !== null) { setAuto(true); setMode("phone"); } else setRinging(soon);
    }, DEMO_WAIT);
    return () => clearTimeout(t);
  }, [soon, open, reporting, dialCode]);
  const here = soon?.visitId === open ? soon : onSite.find((f) => f.visitId === open);
  async function replay(visitId: string) {
    setMarking(true); setNotice(null);
    try { await call("/api/reports/rejouer", { visitId }); reload(); setMarks((n) => n + 1); } catch (e) { setNotice((e as Error).message); } finally { setMarking(false); }
  }
  async function later() {
    if (!ringing) return;
    const [h, m] = time.split(":").map(Number);
    const total = Math.min(h * 60 + m + 30, 1439);
    const until = `${today}T${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    try { await call("/api/follow-ups", { visitId: ringing.visitId, until }); setNotice(`Rappel prévu à ${until.slice(11)}.`); }
    catch (e) { setNotice((e as Error).message); }
    setRinging(null);
  }
  async function missed(visitId: string) { // the company's rules decide: call again later, or tell the office
    try {
      const r = await call<{ made: number; attempts: number; next: string | null }>("/api/calls/missed", { visitId, now: `${today}T${time}` });
      setNotice(r.next ? `Pas de compte rendu. Appel ${r.made} sur ${r.attempts}, prochain essai à ${r.next.slice(11)}.` : `Pas de compte rendu après ${r.made} appel${r.made > 1 ? "s" : ""} : le bureau est prévenu.`);
      setCalm(true); setMode(null); setOpen(null); setSent(false);
    } catch (e) { setNotice((e as Error).message); }
  }
  const ringPhone = (id: string) => { setAuto(dialCode !== null); setOpen(id); setMode("phone"); setRinging(null); setNotice(null); setSent(false); };
  const start = (id: string) => { unlockVoice(); setStarted(null); setOpen(id); setMode("call"); setRinging(null); setNotice(null); setSent(false); };
  function finished({ report }: { report: Report; drafts: Draft[] }) {
    const paused = report.outcome === "not_finished";
    setMode(null); setOpen(null); setCalm(true); setSent(true); reload();
    setNotice(paused ? "C'est noté, l'intervention continue." : "Compte rendu envoyé au bureau. Bonne route !");
    if (paused) call("/api/follow-ups", { visitId: report.visitId, until: `${today}T${time < "23:00" ? String(Number(time.slice(0, 2)) + 1).padStart(2, "0") + time.slice(2) : "23:59"}` }).catch((e) => setNotice(e.message));
  }

  const ends = [...new Set(mine.map((v) => v.slot.split("-")[1]))].map((e) => { const [h, m] = e.split(":").map(Number), s = h * 60 + m + 5; return { t: `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`, waits: left.some((v) => v.slot.endsWith(e)) }; });
  const gone = mine.filter((v) => reported.has(v.id));
  const advice = brief?.find((l) => l.startsWith("Pièce")) ?? brief?.[0];
  if (ringing) return <div className="halo fixed inset-0 z-30 overflow-y-auto" role="alertdialog" aria-modal="true" aria-labelledby="ring-title" aria-describedby="ring-client ring-why">
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center px-6 pt-8 pb-8 text-center">
      <Mark /><p className="mt-2 font-semibold tracking-[-0.015em]">Appel de Premier Passage</p>
      <span className="mt-6 grid size-13 place-items-center rounded-2xl bg-accent-soft text-accent-ink" aria-hidden><PhoneCall className="size-6" strokeWidth={1.75} /></span>
      <h1 id="ring-title" className="mt-4 text-[1.875rem] leading-[1.1] font-semibold tracking-[-0.04em]">Compte rendu<br />de l'intervention</h1>
      <p id="ring-client" className="mt-3 text-lg font-semibold">{ringing.customer}</p>
      <p id="ring-why" className="mt-0.5 text-mute">{ringing.arrivedAt && ringing.usual ? `Sur place depuis ${ringing.arrivedAt.slice(11)}. Ce type de visite dure en général ${lasts(ringing.usual)}.` : `Le créneau s'est terminé à ${ringing.end.slice(11)}.`} Il manque ton compte rendu. <span className="whitespace-nowrap">{ringing.visitId}</span></p>
      <div className="relative my-auto size-44 shrink-0 max-[700px]:my-6 [@media(max-height:760px)]:size-32" aria-hidden><Waves /><Sphere name="appel" eager className="size-full" /></div>
      <div className="relative mt-6 grid w-full gap-3"><Button autoFocus variant="go" size="touch" className="min-h-16 rounded-full! text-lg" onClick={() => start(ringing.visitId)}><Phone className="size-5" aria-hidden />Répondre</Button>
        {phone && <Button size="touch" onClick={() => ringPhone(ringing.visitId)}><PhoneIncoming className="size-5" aria-hidden />Recevoir l'appel au téléphone</Button>}
        <Button size="touch" onClick={later}>Pas maintenant, rappeler dans 30 min</Button></div>
    </div></div>;

  return <main id="contenu" className="mx-auto grid w-full max-w-lg gap-5 px-4 pt-5 text-base lg:pt-8">
    {error && <Failure message={error} retry={reload} />}
    {!visit && <>
      <header className="relative flex min-h-36 items-end"><div><p className="flex items-center gap-3 text-accent-ink"><span className="h-0.5 w-8 rounded-full bg-accent" aria-hidden />{me?.name ?? "Technicien"}</p><h1 className="mt-2 text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.045em]">Mon<br />travail<Dot /></h1></div><Sphere name="froid" eager className="absolute! top-0 right-2 w-36" /></header>
      {notice && (sent ? <div role="status" className={cn(cardClass, "flex animate-enter items-center gap-4 p-4")}><span className="grid size-11 shrink-0 place-items-center rounded-full bg-good-soft text-good-ink"><Check className="size-6" aria-hidden /></span><p className="text-lg font-semibold">{notice}</p></div>
        : <Notice tone="neutral" role="status" icon={Clock}>{notice}</Notice>)}
      {!data && !error && <Loading label="Chargement des visites" rows={3} />}
      {next && <section aria-labelledby="next" className="glass grid gap-4 rounded-3xl p-5"><div className="flex items-center justify-between gap-3"><h2 id="next" className="font-semibold text-accent-ink">{next.slot.split("-")[1] < time ? "Compte rendu à faire" : "Prochain rendez-vous"}</h2>{next.priority === "P1" && <Badge tone="bad">Urgent</Badge>}</div>
        <div><p className="text-[1.75rem] leading-tight font-semibold tracking-[-0.035em] wrap-anywhere">{next.customer.name}</p><p className="mt-1 text-lg tabular-nums">{next.slot.replace("-", " à ")} <span className="text-mute">· {TYPE[next.type]}</span></p></div>
        <div className="divide-y divide-line border-y border-line">{next.customer.address && <Item icon={MapPin}>{next.customer.address}</Item>}{next.equipment && <Item icon={Refrigerator}>{next.equipment.type}, {next.equipment.brand}</Item>}
          {next.expectedPart && <Item icon={Package} title="Pièce à emporter">{catalogue.find((p) => p.ref === next.expectedPart)?.label ?? next.expectedPart}</Item>}{advice && <BriefLine line={advice} />}</div>
        <Button variant="go" size="touch" className="min-h-20 rounded-full! text-xl" busy={marking} onClick={() => arrive(next)}><MapPinCheck className="size-5" aria-hidden />Je suis arrivé(e)</Button>
        <p className="-mt-1 text-center text-sm text-mute">L'assistant estime la durée, puis t'appelle.</p>
        <Button size="touch" className="min-h-14 rounded-full! text-lg" onClick={() => start(next.id)}><Mic className="size-5" aria-hidden />J'ai fini, je raconte</Button>
        <Button size="touch" onClick={() => { setOpen(next.id); setMode(null); setNotice(null); setSent(false); }}>Voir la fiche complète</Button></section>}
      {data && mine.length > 0 && !next && <Notice tone="good" title="Journée terminée">Tous tes comptes rendus sont envoyés.</Notice>}
      {data && <div className={cn(cardClass, "grid gap-4 p-4")}>
        <Field label="Heure simulée pour la démonstration" hint={<><span className="inline-block first-letter:uppercase">{today && day(today)}</span>. Sans compte rendu, l'écran sonne à la fin prévue de la visite. Après avoir tapé une heure, appuyez sur Entrée.</>}><input className={cn(inputClass, "min-h-12 sm:text-base!")} type="time" value={typed} onChange={(e) => setTyped(e.target.value)} onBlur={() => typed ? typed !== time && goTo(typed) : setTyped(time)} onKeyDown={(e) => { if (e.key === "Enter") goTo(typed); }} /></Field>
        <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-mute">Fin de visite :</span>{ends.map(({ t, waits }) => <Button key={t} aria-pressed={time === t} variant={waits ? "primary" : "secondary"} onClick={() => goTo(t)}><PhoneCall className="size-4" aria-hidden />Aller à {t}</Button>)}</div>
        {gone.length > 0 && <Notice tone="good">Compte rendu déjà envoyé pour {gone.map((v) => v.customer.name).join(" et ")} : l'assistant n'appellera plus. Ouvrez la visite pour la rejouer.</Notice>}</div>}
      {tech && phone && !free && <AutoCallSwitch code={autoCode} onChange={setAutoCode} />}
      {data && !mine.length && <Empty icon={Wrench} title="Aucune visite aujourd'hui">Tes visites du jour s'affichent ici.</Empty>}
      {mine.length > 0 && <section className="grid gap-3"><h2 className="mt-2 text-xl font-semibold tracking-[-0.025em]">{mine.length > 1 ? `${mine.length} visites aujourd'hui` : "1 visite aujourd'hui"}</h2>{mine.map((v) => <button type="button" className={cn(cardClass, "flex items-center gap-3 p-5 text-left transition hover:border-accent/40 hover:shadow-lift")} key={v.id} onClick={() => { setOpen(v.id); setMode(null); setNotice(null); setSent(false); }}>
        <span className="grid min-w-0 flex-1 gap-1"><span className="flex flex-wrap items-center justify-between gap-2"><b className="font-semibold tabular-nums">{v.slot.replace("-", " à ")}</b><Badge tone={statusTone(v.status)}>{reported.has(v.id) ? "Compte rendu envoyé" : statusText(v.status)}</Badge></span>
          <span className="text-lg leading-snug font-medium">{v.customer.name}</span><span className="text-mute">{v.equipment?.type ?? "Appareil à préciser"}</span></span><ChevronRight className="size-5 shrink-0 text-mute" aria-hidden /></button>)}</section>}
    </>}
    {visit && <>
      <div><Button variant="ghost" size="touch" className="-ml-3 px-3" onClick={() => { setOpen(null); setMode(null); setSoon(null); }}><ArrowLeft className="size-5" aria-hidden />Retour</Button>
        {reporting ? <><h1 className="text-xl leading-tight font-semibold tracking-[-0.025em]">{visit.customer.name}</h1><p className="mt-0.5 text-mute">{visit.slot.replace("-", " à ")} · {TYPE[visit.type]}</p></>
          : <div className="relative mt-1 flex min-h-32 items-end pr-32"><h1 className="text-[2rem] leading-[1.05] font-semibold tracking-[-0.04em] wrap-anywhere">{visit.customer.name}</h1><Sphere name="froid" eager className="absolute! -top-8 right-2 w-32" /></div>}</div>
      {!reporting ? <><div className="divide-y divide-line">
        <Item icon={Clock} title="Créneau">{visit.slot.replace("-", " à ")} · {TYPE[visit.type]}</Item>
        {visit.customer.address && <Item icon={MapPin} title="Adresse">{visit.customer.address}</Item>}
        <Item icon={Refrigerator} title="Appareil">{visit.equipment ? <>{visit.equipment.type}, {visit.equipment.brand} {visit.equipment.model}{visit.equipment.location && `, ${visit.equipment.location}`}</> : "À identifier sur place"}</Item>
        {visit.problem && <Item icon={TriangleAlert} tone="warn" title="Problème signalé">« {visit.problem} »</Item>}
        {visit.expectedPart && <Item icon={Package} title="Pièce à emporter">{catalogue.find((p) => p.ref === visit.expectedPart)?.label} <span className="text-sm text-mute">{visit.expectedPart}</span></Item>}
        <Item icon={ShieldCheck} title="Contrat">{visit.contract ? visit.contract.plan : "Aucun"}</Item>
        <Item icon={FileText} title="Intervention">{visit.id}</Item></div>
        {briefError && <Failure message={`Les conseils avant la visite ne sont pas disponibles. ${briefError}`} retry={() => setBriefTry(briefTry + 1)} />}
        {brief && <section className="glass grid gap-1 rounded-3xl px-5 py-4"><h2 className="text-xl font-semibold tracking-[-0.025em]">Avant d'y aller</h2><div className="divide-y divide-line">{brief.map((line, i) => <BriefLine key={i} line={line} />)}</div></section>}
        {reported.has(visit.id) && <Notice tone="good" role="status" title="Compte rendu déjà envoyé"><p>Le bureau l'a reçu. Dans cette démonstration, tu peux effacer ce compte rendu et sa facture pour refaire l'appel.</p><Button className="mt-2" busy={marking} onClick={() => replay(visit.id)}>Rejouer cette visite</Button></Notice>}
        {!reported.has(visit.id) && visit.status !== "completed" && visit.status !== "cancelled" && <>{notice && <Notice tone="warn" role="alert">{notice}</Notice>}
          {here?.arrivedAt ? <div role="status" className={cn(cardClass, "flex animate-enter items-center gap-4 p-4")}><IconTile icon={MapPinCheck} tone="good" /><p className="min-w-0 flex-1"><b className="font-semibold">Sur place depuis {here.arrivedAt.slice(11)}</b><span className="block text-sm text-mute">Ce type de visite dure en général {lasts(here.usual ?? 0)}. Sans nouvelles, je t'appelle à {here.dueAt.slice(11)}.{soon && <b className="block font-semibold text-accent-ink">Démonstration : appel dans 2 secondes…</b>}</span></p><Button variant="ghost" busy={marking} onClick={() => arrive(visit, false)}>Annuler</Button></div>
            : <Button variant="go" size="touch" className="min-h-16 rounded-full! text-lg" busy={marking} onClick={() => arrive(visit)}><MapPinCheck className="size-5" aria-hidden />Je suis arrivé(e)</Button>}
          <Button variant="primary" size="touch" className="z-10 min-h-16 rounded-full! text-lg max-lg:sticky max-lg:bottom-[calc(var(--dock)+env(safe-area-inset-bottom))]" onClick={() => start(visit.id)}><Mic className="size-5" aria-hidden />J'ai fini, je raconte</Button><div className="-mt-2 grid gap-2.5">
          <Button size="touch" onClick={() => { setStarted(null); setMode("form"); }}><PencilLine className="size-5" aria-hidden />Remplir à la main</Button>
          {phone && <Button variant="ghost" size="touch" onClick={() => ringPhone(visit.id)}><PhoneIncoming className="size-5" aria-hidden />Recevoir l'appel au téléphone</Button>}</div></>}</>
      : mode === "phone" ? <PhoneScreen key={visit.id} onCode={setAutoCode} visit={visit} free={free} autoCode={auto ? dialCode : null} onScreen={() => start(visit.id)} onMissed={() => missed(visit.id)} onDone={() => { setMode(null); setOpen(null); setCalm(true); setSent(true); reload(); setNotice("Compte rendu envoyé au bureau. Bonne route !"); }} />
      : mode === "call" ? <CallScreen visit={visit} onDone={finished} onForm={(facts, transcript) => {
          setStarted(facts && { ...facts, id: "", visitId: visit.id, source: "voice", transcript, createdAt: "" }); setMode("form"); }} />
      : <ReportForm visit={visit} initial={started} onDone={finished} />}
    </>}
  </main>;
}

const lasts = (m: number) => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`;
function Item({ icon, title, children, tone }: { icon: LucideIcon; title?: string; children: React.ReactNode; tone?: Tone }) {
  return <div className="flex gap-4 py-3"><IconTile icon={icon} tone={tone} /><div className="min-w-0 self-center wrap-anywhere">{title && <p className="text-sm text-mute">{title}</p>}<p>{children}</p></div></div>;
}
/** The briefing service writes "Titre — texte" on each line: show the title apart, keep the words unchanged. */
function BriefLine({ line }: { line: string }) {
  const at = line.indexOf(" — "), title = at > 0 && at < 60 ? line.slice(0, at) : undefined, text = title ? line.slice(at + 3) : line;
  const [icon, tone]: [LucideIcon, Tone] = title?.startsWith("Note") ? [Wrench, "brand"] : title?.startsWith("Pièce") ? [Package, "brand"] : [TriangleAlert, "warn"];
  return <Item icon={icon} title={title} tone={tone}>{text}</Item>;
}
