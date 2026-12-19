"use client";
import { AlertTriangle, Check, CircleHelp, Download, FileUp, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { checkVisit, Mapping } from "../connect";
import { call } from "./api";
import { isoDate, readTable } from "./csv";
import { Badge, Button, buttonClass, cn, Failure, Field, inputClass, Notice, type Tone } from "./kit";
type Line = ReturnType<typeof checkVisit> & { id: string | null };
interface Result { total: number; toCheck: number; needed: number; unknown: number; results: Line[] }
const LABEL: Record<keyof Mapping, string> = { client: "Code du client", part: "Pièce à poser", type: "Type de visite", date: "Date prévue", id: "Numéro de visite" };
const ORDER = Object.keys(LABEL) as (keyof Mapping)[];
const STATE: Record<Line["needed"], [string, Tone, typeof Check]> = { to_check: ["À vérifier", "warn", AlertTriangle], unknown: ["Inconnu", "neutral", CircleHelp], needed: ["Visite utile", "good", Check] };
const RANK = { to_check: 0, unknown: 1, needed: 2 };
const LIMIT = 500;

/** Drop a file, confirm what the AI understood, see which trips look useless. */
export function ImportPlanning() {
  const input = useRef<HTMLInputElement>(null);
  const [table, setTable] = useState<{ name: string; headers: string[]; rows: string[][] } | null>(null);
  const [map, setMap] = useState<Mapping | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState<"read" | "check" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  async function read(file: File | undefined) {
    if (!file) return;
    setBusy("read"); setProblem(null); setResult(null); setTable(null); setMap(null);
    try {
      const t = await readTable(file);
      setTable({ name: file.name, ...t });
      setMap({ id: null, client: null, part: null, type: null, date: null });
      setMap((await call<{ mapping: Mapping }>("/api/connexions/colonnes", { headers: t.headers.map((h) => h.slice(0, 80)), rows: t.rows.slice(0, 3).map((r) => r.map((c) => c.slice(0, 120))) })).mapping);
    } catch (e) { setProblem((e as Error).message); } finally { setBusy(null); if (input.current) input.current.value = ""; }
  }
  async function check() {
    if (!table || !map?.client) return;
    setBusy("check"); setProblem(null);
    const at = (r: string[], f: keyof Mapping) => map[f] === null ? null : (r[table.headers.indexOf(map[f])] ?? "").trim().slice(0, 60) || null;
    try { setResult(await call("/api/connexions/import", { rows: table.rows.slice(0, LIMIT).map((r) => ({ id: at(r, "id"), client: at(r, "client") ?? "", part: at(r, "part"), type: at(r, "type"), date: isoDate(at(r, "date") ?? "") })) })); }
    catch (e) { setProblem((e as Error).message); } finally { setBusy(null); }
  }
  return <div className="grid gap-5">
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) read(e.dataTransfer.files[0]); }}
      className={cn("flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-field/60 bg-card/60 p-5 transition-colors", over && "border-accent bg-accent-soft")}>
      <FileUp className="size-7 shrink-0 text-accent" strokeWidth={1.6} aria-hidden /><p className="min-w-0 flex-1 basis-56">{table ? <><b className="font-semibold wrap-anywhere">{table.name}</b><span className="block text-sm text-mute">{table.rows.length.toLocaleString("fr-FR")} visites, {table.headers.length} colonnes</span></> : <>Déposez un planning au format CSV, même avec d'autres titres de colonnes.<span className="block text-sm text-mute">Rien n'est enregistré.</span></>}</p>
      <input ref={input} id="planning" type="file" accept=".csv,.txt,text/csv" className="sr-only" onChange={(e) => read(e.target.files?.[0])} />
      <div className="flex flex-wrap gap-2"><Button variant={table ? "secondary" : "primary"} busy={busy === "read"} disabled={busy !== null} onClick={() => input.current?.click()}><Upload className="size-4" aria-hidden />{table ? "Autre fichier" : "Choisir un fichier"}</Button>
        {!table && <a className={buttonClass("ghost")} href="/exemple-planning.csv" download><Download className="size-4" aria-hidden />Fichier d'exemple</a>}</div></div>
    {busy === "read" && <p role="status" className="text-mute">L'assistant lit les colonnes…</p>}
    {problem && <Failure message={problem} />}
    {table && map && busy !== "read" && !result && <div className="grid gap-4"><p><b className="font-semibold">Est-ce bien cela ?</b> <span className="text-mute">L'assistant a proposé une colonne pour chaque information. Corrigez si besoin.</span></p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{ORDER.map((f) => <Field key={f} label={LABEL[f]} hint={map[f] && `Exemple : ${table.rows.map((r) => r[table.headers.indexOf(map[f]!)]).find((c) => c?.trim()) ?? "colonne vide"}`}><select className={inputClass} value={map[f] ?? ""} onChange={(e) => setMap({ ...map, [f]: e.target.value || null })}><option value="">{f === "client" ? "Choisir une colonne" : "Pas dans ce fichier"}</option>{table.headers.map((h) => <option key={h} value={h}>{h}</option>)}</select></Field>)}</div>
      {table.rows.length > LIMIT && <Notice tone="warn">Seules les {LIMIT} premières visites seront vérifiées.</Notice>}
      <div><Button variant="primary" size="touch" busy={busy === "check"} disabled={!map.client || busy !== null} onClick={check}>Oui, vérifier les visites</Button></div></div>}
    {result && <div className="grid gap-4" role="status"><p className="text-xl font-semibold tracking-[-0.02em]">{result.toCheck > 0 ? `${result.toCheck} visite${result.toCheck > 1 ? "s" : ""} sur ${result.total} à vérifier avant de partir` : `Aucun doute sur ces ${result.total} visites`}</p>
      {result.unknown > 0 && <p className="text-mute">{result.unknown} ligne{result.unknown > 1 ? "s" : ""} avec un client ou une pièce inconnus.</p>}
      <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto border-y border-line" tabIndex={0} aria-label="Résultat par visite">{[...result.results].sort((a, b) => RANK[a.needed] - RANK[b.needed]).map((r, i) => { const [word, tone, icon] = STATE[r.needed]; return <li key={i} className="grid gap-2 py-3 sm:grid-cols-[8rem_1fr]"><Badge tone={tone} icon={icon}>{word}</Badge>
        <div className="min-w-0 wrap-anywhere"><p className="font-medium">{r.client.name ?? (r.client.id || "Client absent")}{r.id && <span className="font-normal text-mute"> · {r.id}</span>}</p><p className="text-sm text-mute">{r.reason}</p></div></li>; })}</ul>
      <div><Button onClick={() => setResult(null)}>Revoir les colonnes</Button></div></div>}
  </div>;
}
