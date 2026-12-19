"use client";
import { ArrowLeft, Check, ChevronRight, Clock, MapPin, Mic, Package, PencilLine, Phone, PhoneIncoming, Refrigerator, ShieldAlert, Smartphone, TriangleAlert, Wrench, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { Draft, FollowUp, Report, Visit } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { AutoCallSwitch, justEnded, useAutoCall } from "@/lib/ui/AutoCall";
import { CallScreen } from "@/lib/ui/CallScreen";
import { Badge, Button, cardClass, cn, Empty, Failure, Field, IconTile, inputClass, Loading, Notice, statusText, statusTone, type Tone } from "@/lib/ui/kit";
import { day, TYPE } from "@/lib/ui/labels";
import { PhoneScreen } from "@/lib/ui/PhoneScreen";
import { ReportForm } from "@/lib/ui/ReportForm";
import { Waves } from "@/lib/ui/VoiceOrb";
import { ring, unlockVoice } from "@/lib/ui/voice";

export default function Technician() {
  const { data, error, reload } = useApi<{ snapshotDate: string; visits: Visit[] }>("/api/visits");
  const catalogue = useApi<{ parts: { ref: string; label: string }[] }>("/api/catalogue").data?.parts ?? [];
  const [tech, setTech] = useState("");
  const [time, setTime] = useState("08:00"); // demonstration clock, always shown as such
  const [open, setOpen] = useState<string | null>(null);
  const [mode, setMode] = useState<"call" | "form" | "phone" | null>(null);
  const [started, setStarted] = useState<Report | null>(null); // what the call already collected, if they switch to the form
  const reporting = mode !== null;
  const [calm, setCalm] = useState(false);
  const [autoCode, setAutoCode] = useAutoCall();
  const [auto, setAuto] = useState(false); // this phone call was started by the assistant, not by a button
  const [ringing, setRinging] = useState<FollowUp | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const today = data?.snapshotDate ?? "";
  const mine = (data?.visits ?? []).filter((v) => v.technician.id === tech && v.date === today).sort((a, b) => a.slot.localeCompare(b.slot));
  const techs = [...new Map((data?.visits ?? []).filter((v) => v.date === today).map((v) => [v.technician.id, `${v.technician.name} (${v.branch})`]))].sort((a, b) => a[1].localeCompare(b[1]));
  const visit = mine.find((v) => v.id === open);

  useEffect(() => {
    if (!tech || !today || reporting || ringing || calm) return;
    let live = true;
    call<{ followUps: FollowUp[] }>(`/api/follow-ups?now=${today}T${time}&technician=${tech}`)
      .then((r) => {
        const next = r.followUps[0];
        if (!live || !next) return;
        if (autoCode && justEnded(next.slotEnd, `${today}T${time}`)) { setAuto(true); setOpen(next.visitId); setMode("phone"); setNotice(null); setSent(false); }
        else setRinging(next);
      }, (e) => live && setNotice(e.message));
    return () => { live = false; };
  }, [tech, today, time, reporting, ringing, calm, data, autoCode]);
  useEffect(() => { // after a report, leave twenty seconds to read the confirmation before the next call
    if (!calm) return;
    const t = setTimeout(() => setCalm(false), 20000);
    return () => clearTimeout(t);
  }, [calm]);

  useEffect(() => (ringing ? ring() : undefined), [ringing]);
  const [brief, setBrief] = useState<string[] | null>(null);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [briefTry, setBriefTry] = useState(0);
  const opened = visit?.id;
  useEffect(() => {
    setBrief(null); setBriefError(null);
    if (!opened) return;
    let live = true;
    // The first two lines repeat the card above: keep the notes, the likely parts and the points to check.
    call<{ brief: string }>("/api/brief", { visitId: opened }).then((r) => { const rest = r.brief.split("\n").slice(2); if (live && rest.length) setBrief(rest); }, (e) => live && setBriefError((e as Error).message));
    return () => { live = false; };
  }, [opened, briefTry]);

  async function later() {
    if (!ringing) return;
    const [h, m] = time.split(":").map(Number);
    const total = Math.min(h * 60 + m + 30, 1439);
    const until = `${today}T${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    try { await call("/api/follow-ups", { visitId: ringing.visitId, until }); setNotice(`Rappel prévu à ${until.slice(11)}.`); }
    catch (e) { setNotice((e as Error).message); }
    setRinging(null);
  }
  const phone = useApi<{ available: boolean }>("/api/calls").data?.available;
  const ringPhone = (id: string) => { setAuto(false); setOpen(id); setMode("phone"); setRinging(null); setNotice(null); setSent(false); };
  const start = (id: string) => { unlockVoice(); setStarted(null); setOpen(id); setMode("call"); setRinging(null); setNotice(null); setSent(false); };
  function finished({ report }: { report: Report; drafts: Draft[] }) {
    const paused = report.outcome === "not_finished";
    setMode(null); setOpen(null); setCalm(true); setSent(true); reload();
    setNotice(paused ? "C'est noté, l'intervention continue." : "Compte rendu envoyé au bureau. Bonne route !");
    if (paused) call("/api/follow-ups", { visitId: report.visitId, until: `${today}T${time < "23:00" ? String(Number(time.slice(0, 2)) + 1).padStart(2, "0") + time.slice(2) : "23:59"}` }).catch((e) => setNotice(e.message));
  }

  if (ringing) return <div className="halo fixed inset-0 z-30 overflow-y-auto" role="alertdialog" aria-modal="true" aria-labelledby="ring-title" aria-describedby="ring-why">
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center px-6 pt-14 pb-8 text-center">
      <p className="tint rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary-ink">Appel de Premier Passage</p>
      <h1 id="ring-title" className="mt-4 text-[1.75rem] leading-tight font-semibold tracking-[-0.025em]">{ringing.customer}</h1>
      <p id="ring-why" className="mt-2 text-lg text-mute">Le créneau s'est terminé à {ringing.slotEnd.slice(11)}. Il manque ton compte rendu.</p>
      <p className="mt-1 text-sm text-mute">Intervention {ringing.visitId}</p>
      <div className="relative my-auto grid size-36 place-items-center" aria-hidden><Waves /><span className="orb relative grid size-36 place-items-center rounded-full text-white"><Phone className="size-13" strokeWidth={1.75} /></span></div>
      <div className="grid w-full gap-3"><Button autoFocus variant="primary" size="touch" className="min-h-16 text-lg" onClick={() => start(ringing.visitId)}><Phone className="size-5" aria-hidden />Répondre</Button>
        {phone && <Button size="touch" className="min-h-14" onClick={() => ringPhone(ringing.visitId)}><PhoneIncoming className="size-5" aria-hidden />Recevoir l'appel au téléphone</Button>}
        <Button size="touch" className="min-h-14" onClick={later}>Pas maintenant, rappeler dans 30 min</Button></div>
    </div></div>;

  return <main id="contenu" className="mx-auto grid w-full max-w-lg gap-5 px-4 py-5 text-base lg:py-8">
    {error && <Failure message={error} retry={reload} />}
    {!visit && <>
      <h1 className="flex items-center gap-3.5 text-[1.75rem] font-semibold tracking-[-0.025em]"><IconTile icon={Smartphone} tone="violet" size="lg" />Mon travail</h1>
      {notice && (sent ? <div role="status" className={cn(cardClass, "flex animate-enter items-center gap-4 p-4")}><span className="grid size-11 shrink-0 place-items-center rounded-full bg-good-soft text-good-ink"><Check className="size-6" aria-hidden /></span><p className="text-lg font-semibold">{notice}</p></div>
        : <Notice tone="neutral" role="status" icon={Clock}>{notice}</Notice>)}
      {!data && !error && <Loading label="Chargement des visites" rows={3} />}
      {data && <div className={cn(cardClass, "grid gap-4 p-4")}>
        <Field label="Technicien"><select className={cn(inputClass, "min-h-12 sm:text-base!")} value={tech} onChange={(e) => { setTech(e.target.value); setNotice(null); setSent(false); }}><option value="">Choisir un nom</option>{techs.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field>
        {tech && <Field label="Heure simulée pour la démonstration" hint={<><span className="inline-block first-letter:uppercase">{today && day(today)}</span>. À la fin d'un créneau sans compte rendu, l'écran sonne.</>}><input className={cn(inputClass, "min-h-12 sm:text-base!")} type="time" value={time} onChange={(e) => { if (e.target.value) { setTime(e.target.value); setCalm(false); } }} /></Field>}</div>}
      {tech && phone && <AutoCallSwitch code={autoCode} onChange={setAutoCode} />}
      {data && !tech && <Empty icon={Wrench} title="Choisis ton nom">Tes visites du jour s'affichent ici.</Empty>}
      {mine.length > 0 && <section className="grid gap-3"><h2 className="font-semibold">{mine.length > 1 ? `${mine.length} visites aujourd'hui` : "1 visite aujourd'hui"}</h2>{mine.map((v) => <button type="button" className={cn(cardClass, "flex items-center gap-3 p-4 text-left transition hover:border-primary/40 hover:shadow-lift")} key={v.id} onClick={() => { setOpen(v.id); setMode(null); setNotice(null); setSent(false); }}>
        <span className="grid min-w-0 flex-1 gap-1"><span className="flex flex-wrap items-center justify-between gap-2"><b className="font-semibold tabular-nums">{v.slot.replace("-", " à ")}</b><Badge tone={statusTone(v.status)}>{statusText(v.status)}</Badge></span>
          <span className="text-lg leading-snug font-medium">{v.customer.name}</span><span className="text-mute">{v.equipment?.type ?? "Appareil à préciser"}</span></span><ChevronRight className="size-5 shrink-0 text-mute" aria-hidden /></button>)}</section>}
    </>}
    {visit && <>
      <div><Button variant="ghost" size="touch" className="-ml-3 px-3" onClick={() => { setOpen(null); setMode(null); }}><ArrowLeft className="size-5" aria-hidden />Retour</Button>
        <h1 className="mt-1 text-2xl leading-tight font-semibold tracking-[-0.025em]">{visit.customer.name}</h1>
        {!reporting && visit.customer.address && <p className="mt-1 flex gap-1.5 text-mute"><MapPin className="mt-1 size-4 shrink-0" aria-hidden />{visit.customer.address}</p>}
        <p className="mt-1 flex gap-1.5 text-mute"><Clock className="mt-1 size-4 shrink-0" aria-hidden />{visit.slot.replace("-", " à ")} · {TYPE[visit.type]}</p></div>
      {!reporting ? <><div className={cn(cardClass, "divide-y divide-line")}>
        <Item icon={Refrigerator} title="Appareil">{visit.equipment ? <>{visit.equipment.type}, {visit.equipment.brand} {visit.equipment.model}{visit.equipment.location && `, ${visit.equipment.location}`}</> : "À identifier sur place"}</Item>
        {visit.problem && <Item icon={TriangleAlert} tone="warn" title="Problème signalé">« {visit.problem} »</Item>}
        {visit.expectedPart && <Item icon={Package} tone="violet" title="Pièce à emporter">{catalogue.find((p) => p.ref === visit.expectedPart)?.label} <span className="text-sm text-mute">{visit.expectedPart}</span></Item>}
        <Item icon={ShieldAlert} tone="neutral" title="Contrat">{visit.contract ? visit.contract.plan : "Aucun"}</Item></div>
        {briefError && <Failure message={`Les conseils avant la visite ne sont pas disponibles. ${briefError}`} retry={() => setBriefTry(briefTry + 1)} />}
        {brief && <section className={cn(cardClass, "grid gap-1")}><h2 className="px-4 pt-4 font-semibold">Avant d'y aller</h2><div className="divide-y divide-line">{brief.map((line, i) => <BriefLine key={i} line={line} />)}</div></section>}
        {visit.status !== "completed" && visit.status !== "cancelled" && <div className="sticky bottom-0 -mx-4 grid gap-2 border-t border-line bg-canvas p-4"><Button variant="primary" size="touch" className="min-h-16 text-lg" onClick={() => start(visit.id)}><Mic className="size-5" aria-hidden />J'ai fini, je raconte</Button>
          <Button size="touch" onClick={() => { setStarted(null); setMode("form"); }}><PencilLine className="size-5" aria-hidden />Remplir à la main</Button>
          {phone && <Button variant="ghost" size="touch" onClick={() => ringPhone(visit.id)}><PhoneIncoming className="size-5" aria-hidden />Recevoir l'appel au téléphone</Button>}</div>}</>
      : mode === "phone" ? <PhoneScreen key={visit.id} visit={visit} autoCode={auto ? autoCode : null} onScreen={() => start(visit.id)} onDone={() => { setMode(null); setOpen(null); setCalm(true); setSent(true); reload(); setNotice("Compte rendu envoyé au bureau. Bonne route !"); }} />
      : mode === "call" ? <CallScreen visit={visit} onDone={finished} onForm={(facts, transcript) => {
          setStarted(facts && { ...facts, id: "", visitId: visit.id, source: "voice", transcript, createdAt: "" }); setMode("form"); }} />
      : <ReportForm visit={visit} initial={started} onDone={finished} />}
    </>}
  </main>;
}

function Item({ icon, title, children, tone }: { icon: LucideIcon; title?: string; children: React.ReactNode; tone?: Tone }) {
  return <div className="flex gap-3.5 p-4"><IconTile icon={icon} tone={tone} /><div className="min-w-0 self-center wrap-anywhere">{title && <p className="text-sm text-mute">{title}</p>}<p>{children}</p></div></div>;
}
/** The briefing service writes "Titre — texte" on each line: show the title apart, keep the words unchanged. */
function BriefLine({ line }: { line: string }) {
  const at = line.indexOf(" — "), title = at > 0 && at < 60 ? line.slice(0, at) : undefined, text = title ? line.slice(at + 3) : line;
  const [icon, tone]: [LucideIcon, Tone] = title?.startsWith("Note") ? [Wrench, "brand"] : title?.startsWith("Pièce") ? [Package, "violet"] : [TriangleAlert, "warn"];
  return <Item icon={icon} title={title} tone={tone}>{text}</Item>;
}
