"use client";
import { CalendarPlus, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import type { Client, Visit } from "@/lib/types";
import { call, useApi } from "@/lib/ui/api";
import { ClientForm, type Saved } from "@/lib/ui/ClientForm";
import { Badge, Button, Failure, Field, inputClass, Loading, Page, statusText, statusTone } from "@/lib/ui/kit";
import { day } from "@/lib/ui/labels";
interface Data { files: { Paris: number; Lyon: number }; total: number; found: { ref: string; name: string; site: string }[]; added: Client[]; visits: Visit[]; technicians: { id: string; name: string; branch: string }[]; machines: string[] }
const panel = "glass grid min-w-0 content-start gap-5 rounded-3xl p-5 sm:p-8", heading = "text-2xl font-semibold tracking-[-0.03em] sm:text-3xl";
const SLOTS = ["08:00-10:00", "10:00-12:00", "13:30-15:30", "15:30-17:30"];

export default function Clients() {
  const [q, setQ] = useState(""), asked = useDeferredValue(q);
  const { data, error, reload } = useApi<Data>(`/api/clients?q=${encodeURIComponent(asked)}`);
  const [open, setOpen] = useState<string | null>(null);
  return <Page stacked title="Clients" lead="Paris et Lyon au même endroit" intro="Les fichiers de Sellsy et d'EBP, et les nouveaux clients ajoutés ici ou envoyés par l'API.">
    {error && <Failure message={error} retry={reload} />}{!data && !error && <Loading label="Chargement des clients" />}
    {data && <>
      <section aria-labelledby="new" className={panel}><div><h2 id="new" className={heading}>Nouveau client</h2><p className="mt-1 text-mute">Un nom déjà connu est signalé, pour ne pas créer de doublon.</p></div>
        <ClientForm sites={["Paris", "Lyon"]} plans save={async (body) => { const r = await call<Saved>("/api/clients", { do: "clients", with: body }); reload(); return r; }} /></section>
      <section aria-labelledby="added" className={panel}><div><h2 id="added" className={heading}>Clients ajoutés</h2><p className="mt-1 text-mute">Planifiez leur première visite : elle apparaît chez le technicien et à la régulation.</p></div>
        {data.added.length ? <ul className="divide-y divide-line border-y border-line">{data.added.map((c) => <li key={c.ref} className="grid gap-3 py-4"><div className="flex flex-wrap items-center gap-3"><div className="min-w-0 flex-1 basis-56 wrap-anywhere"><b className="font-semibold">{c.name}</b><p className="text-sm text-mute">{[c.ref, c.site, c.plan ? `contrat ${c.plan}` : "sans contrat", c.email].filter(Boolean).join(" · ")}</p></div>
          <Button aria-expanded={open === c.ref} onClick={() => setOpen(open === c.ref ? null : c.ref)}><CalendarPlus className="size-4" aria-hidden />Planifier une visite</Button></div>
          {open === c.ref && <Plan client={c} data={data} done={() => { setOpen(null); reload(); }} />}
          {data.visits.filter((v) => v.customer.id === c.ref).map((v) => <p key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"><Badge tone={statusTone(v.status)}>{statusText(v.status)}</Badge><span>{day(v.date)}, {v.slot.replace("-", " à ")}, {v.technician.name}</span></p>)}</li>)}</ul> : <p className="text-mute">Aucun nouveau client pour l'instant.</p>}</section>
      <section aria-labelledby="files" className={panel}><div><h2 id="files" className={heading}>Clients des fichiers</h2><p className="mt-1 text-mute">{data.files.Paris.toLocaleString("fr-FR")} à Paris (Sellsy), {data.files.Lyon.toLocaleString("fr-FR")} à Lyon (EBP).</p></div>
        <div className="relative max-w-md"><Search className="absolute top-3.5 left-3 size-4 text-mute" aria-hidden /><input className={`${inputClass} pl-9!`} type="search" aria-label="Chercher un client" placeholder="Chercher un nom ou un code" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {asked.trim() && (data.found.length ? <><ul className="divide-y divide-line border-y border-line">{data.found.map((c) => <li key={c.ref} className="flex justify-between gap-4 py-2.5"><span className="min-w-0 wrap-anywhere">{c.name}</span><span className="shrink-0 text-sm text-mute">{c.ref}, {c.site}</span></li>)}</ul>{data.total > data.found.length && <p className="text-sm text-mute">{data.total - data.found.length} autres : précisez le nom.</p>}</> : <p className="text-mute">Aucun client trouvé.</p>)}</section></>}
  </Page>;
}
function Plan({ client, data, done }: { client: Client; data: Data; done: () => void }) {
  const [f, setF] = useState({ technician: "", date: "2026-12-01", slot: SLOTS[0], type: "depannage", machine: "", problem: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const on = (key: keyof typeof f) => ({ className: inputClass, value: f[key], onChange: (e: { target: { value: string } }) => setF({ ...f, [key]: e.target.value }) });
  async function send() { setBusy(true); setProblem(null); try { await call("/api/clients", { do: "visit", with: { ...f, client: client.ref } }); done(); } catch (e) { setProblem((e as Error).message); setBusy(false); } }
  return <form className="grid gap-4 rounded-2xl border border-line bg-card p-4" onSubmit={(e) => { e.preventDefault(); send(); }}>
    <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Technicien"><select required {...on("technician")}><option value="">Choisir</option>{data.technicians.filter((t) => t.branch === client.site).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
      <Field label="Jour"><input type="date" required min="2026-12-01" max="2026-12-05" {...on("date")} /></Field>
      <Field label="Créneau"><select {...on("slot")}>{SLOTS.map((s) => <option key={s} value={s}>{s.replace("-", " à ")}</option>)}</select></Field>
      <Field label="Type de visite"><select {...on("type")}><option value="depannage">Dépannage</option><option value="preventive">Entretien</option><option value="installation">Installation</option><option value="visite_devis">Visite pour devis</option></select></Field>
      <Field label="Appareil"><select {...on("machine")}><option value="">À identifier sur place</option>{data.machines.map((m) => <option key={m}>{m}</option>)}</select></Field>
      <Field label="Problème signalé"><input maxLength={400} {...on("problem")} /></Field></div>
    {problem && <Failure message={problem} />}<div><Button type="submit" variant="primary" busy={busy} disabled={!f.technician}>Planifier</Button></div></form>;
}
