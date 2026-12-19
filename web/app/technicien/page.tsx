"use client";
import { useEffect, useState } from "react";
import type { Draft, FollowUp, Report, Visit } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { day, STATUS, TYPE } from "@/lib/ui/labels";
import { AutoCallSwitch, justEnded, useAutoCall } from "@/lib/ui/AutoCall";
import { CallScreen } from "@/lib/ui/CallScreen";
import { PhoneScreen } from "@/lib/ui/PhoneScreen";
import { ReportForm } from "@/lib/ui/ReportForm";
import { ring, unlockVoice } from "@/lib/ui/voice";

export default function Technician() {
  const { data, error, reload } = useApi<{ snapshotDate: string; visits: Visit[] }>("/api/visits");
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
        if (autoCode && justEnded(next.slotEnd, `${today}T${time}`)) { setAuto(true); setOpen(next.visitId); setMode("phone"); setNotice(null); }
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
  const opened = visit?.id;
  useEffect(() => {
    setBrief(null);
    if (!opened) return;
    let live = true;
    // The first two lines repeat the card above: keep the notes, the likely parts and the points to check.
    call<{ brief: string }>("/api/brief", { visitId: opened }).then((r) => { const rest = r.brief.split("\n").slice(2); if (live && rest.length) setBrief(rest); }, () => {});
    return () => { live = false; };
  }, [opened]);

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
  const ringPhone = (id: string) => { setAuto(false); setOpen(id); setMode("phone"); setRinging(null); setNotice(null); };
  const start = (id: string) => { unlockVoice(); setStarted(null); setOpen(id); setMode("call"); setRinging(null); setNotice(null); };
  function finished({ report }: { report: Report; drafts: Draft[] }) {
    const paused = report.outcome === "not_finished";
    setMode(null); setOpen(null); setCalm(true); reload();
    setNotice(paused ? "C'est noté, l'intervention continue." : "Compte rendu envoyé au bureau. Bonne route !");
    if (paused) call("/api/follow-ups", { visitId: report.visitId, until: `${today}T${time < "23:00" ? String(Number(time.slice(0, 2)) + 1).padStart(2, "0") + time.slice(2) : "23:59"}` }).catch((e) => setNotice(e.message));
  }

  if (ringing) return <div className="ring" role="alertdialog" aria-labelledby="ring-title"><div className="in">
    <div className="pulse" aria-hidden><svg width="40" height="40" viewBox="0 0 24 24" fill="#fff"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11 11 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" /></svg></div>
    <div><h1 id="ring-title">Compte rendu manquant</h1><p>{ringing.customer}<br />Créneau terminé à {ringing.slotEnd.slice(11)}</p></div>
    <button className="btn main big" onClick={() => start(ringing.visitId)}>Répondre</button>
    {phone && <button className="btn big" onClick={() => ringPhone(ringing.visitId)}>Recevoir l'appel au téléphone</button>}
    <button className="btn big" onClick={later}>Pas maintenant, rappeler dans 30 min</button>
  </div></div>;

  return <main className="page narrow stack">
    {error && <div className="err" role="alert">{error}</div>}
    {!visit && <>
      <h1>Mon travail</h1>
      <label className="field"><span>Technicien</span><select value={tech} onChange={(e) => { setTech(e.target.value); setNotice(null); }}><option value="">Choisir un nom</option>{techs.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      {tech && <label className="field"><span>Heure simulée pour la démonstration</span><input type="time" value={time} onChange={(e) => { if (e.target.value) { setTime(e.target.value); setCalm(false); } }} /><span className="small mute">{today && day(today)}. À la fin d'un créneau sans compte rendu, l'écran sonne.</span></label>}
      {tech && phone && <AutoCallSwitch code={autoCode} onChange={setAutoCode} />}
      {notice && <div className="card teal" role="status">{notice}</div>}
      {mine.map((v) => <button className="card item" key={v.id} onClick={() => { setOpen(v.id); setMode(null); setNotice(null); }}>
        <div className="row between"><b>{v.slot.replace("-", " à ")}</b><span className={`tag ${v.status === "completed" || v.status === "report_submitted" ? "green" : ""}`}>{STATUS[v.status]}</span></div>
        <div>{v.customer.name}</div><div className="mute">{v.equipment?.type ?? "Appareil à préciser"}</div></button>)}
    </>}
    {visit && <>
      <button className="btn" style={{ justifySelf: "start" }} onClick={() => { setOpen(null); setMode(null); }}>Retour</button>
      <div><h1>{visit.customer.name}</h1><p className="mute">{visit.customer.address}</p></div>
      {!reporting ? <><div className="card stack">
        <div><b>{visit.slot.replace("-", " à ")}</b> · {TYPE[visit.type]}</div>
        {visit.equipment && <div><b>Appareil</b><br />{visit.equipment.type}, {visit.equipment.brand} {visit.equipment.model}{visit.equipment.location && `, ${visit.equipment.location}`}</div>}
        {visit.problem && <div><b>Problème signalé</b><br />{visit.problem}</div>}
        {visit.expectedPart && <div><b>Pièce à emporter</b><br />{visit.expectedPart}</div>}
        <div><b>Contrat</b><br />{visit.contract ? visit.contract.plan : "Aucun"}</div></div>
        {brief && <div className="card"><h2>Avant d'y aller</h2>{brief.map((line, i) => <p key={i} style={{ overflowWrap: "anywhere" }}>{line}</p>)}</div>}
        {visit.status !== "completed" && visit.status !== "cancelled" && <><button className="btn main big" onClick={() => start(visit.id)}>J'ai fini, je raconte</button>
          <button className="btn big" onClick={() => { setStarted(null); setMode("form"); }}>Remplir à la main</button>
          {phone && <button className="btn big" onClick={() => ringPhone(visit.id)}>Recevoir l'appel au téléphone</button>}</>}</>
      : mode === "phone" ? <PhoneScreen key={visit.id} visit={visit} autoCode={auto ? autoCode : null} onScreen={() => start(visit.id)} onDone={() => { setMode(null); setOpen(null); setCalm(true); reload(); setNotice("Compte rendu envoyé au bureau. Bonne route !"); }} />
      : mode === "call" ? <CallScreen visit={visit} onDone={finished} onForm={(facts, transcript) => {
          setStarted(facts && { ...facts, id: "", visitId: visit.id, source: "voice", transcript, createdAt: "" }); setMode("form"); }} />
      : <ReportForm visit={visit} initial={started} onDone={finished} />}
    </>}
  </main>;
}
