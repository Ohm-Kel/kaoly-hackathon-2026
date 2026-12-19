"use client";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { plain } from "../clients";
import { readTable } from "./csv";
import { Button, Failure, Field, inputClass, Notice } from "./kit";
export interface Saved { created: string[]; updated: string[]; duplicates: { name: string; existing: string }[] }
const EMPTY = { name: "", email: "", phone: "", address: "" };
const many = (n: number, one: string) => `${n} ${one}${n > 1 ? "s" : ""}`;
const COLUMNS: [string, RegExp][] = [["id", /^(id|code|ref|reference)\b|code client|id client/], ["name", /nom|name|raison|client|enseigne/], ["email", /mail|courriel/], ["phone", /tel|phone|mobile|portable/], ["address", /adresse|address|rue/], ["site", /agence|site|branch/]];

/** Adds a customer by hand. With `file`, a whole list can be dropped too. */
export function ClientForm({ sites, plans, file, save }: { sites: string[]; plans?: boolean; file?: boolean; save: (body: unknown) => Promise<Saved> }) {
  const [f, setF] = useState(EMPTY);
  const [site, setSite] = useState(sites[0]);
  const [plan, setPlan] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [twin, setTwin] = useState<string | null>(null);
  async function run(work: () => Promise<void>) { setBusy(true); setProblem(null); setDone(null); try { await work(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); } }
  const one = (force: boolean) => run(async () => {
    const r = await save({ ...f, site, ...(plans ? { plan: plan || null } : {}), ...(force ? { force } : {}) });
    if (r.duplicates.length) return setTwin(r.duplicates[0].existing);
    setTwin(null); setDone(`${f.name} est ajouté.`); setF(EMPTY); setPlan("");
  });
  const list = (chosen: File) => run(async () => {
    const { headers, rows } = await readTable(chosen), used = new Set<number>();
    const at = Object.fromEntries(COLUMNS.map(([key, like]) => { const i = headers.findIndex((h, n) => !used.has(n) && like.test(plain(h))); if (i >= 0) used.add(i); return [key, i]; }));
    if (at.name < 0) throw new Error("Aucune colonne de nom trouvée. Appelez-la « Nom »");
    const total: Saved = { created: [], updated: [], duplicates: [] }, clients = rows.filter((r) => r[at.name]?.trim()).map((r) => Object.fromEntries(COLUMNS.flatMap(([key]) => r[at[key]]?.trim() ? [[key, r[at[key]].trim()]] : [])));
    if (clients.length > 300) throw new Error("300 clients au maximum par fichier");
    for (let i = 0; i < clients.length; i += 100) { const r = await save({ clients: clients.slice(i, i + 100) }); total.created.push(...r.created); total.updated.push(...r.updated); total.duplicates.push(...r.duplicates); }
    setDone(`${many(total.created.length, "client")} ajouté${total.created.length > 1 ? "s" : ""}, ${total.updated.length} mis à jour, ${many(total.duplicates.length, "doublon")} laissé${total.duplicates.length > 1 ? "s" : ""} de côté.`);
  });
  const input = (key: keyof typeof EMPTY, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => <input className={inputClass} value={f[key]} onChange={(e) => { setF({ ...f, [key]: e.target.value }); setTwin(null); setDone(null); }} {...more} />;
  return <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); one(false); }}>
    <div className="grid items-start gap-4 sm:grid-cols-2">
      <Field label="Nom du client">{input("name", { required: true, maxLength: 120 })}</Field>
      <Field label="E-mail">{input("email", { type: "email" })}</Field>
      <Field label="Téléphone">{input("phone", { type: "tel", maxLength: 30 })}</Field>
      <Field label="Adresse">{input("address", { maxLength: 200 })}</Field>
      {sites.length > 1 && <Field label="Agence"><select className={inputClass} value={site} onChange={(e) => setSite(e.target.value)}>{sites.map((s) => <option key={s}>{s}</option>)}</select></Field>}
      {plans && <Field label="Contrat d'entretien"><select className={inputClass} value={plan} onChange={(e) => setPlan(e.target.value)}><option value="">Aucun</option><option>Essentiel</option><option>Confort</option><option>Premium</option></select></Field>}</div>
    {twin && <Notice tone="warn" role="status" title="Un client porte déjà ce nom"><p>Code {twin}. L'ajouter créerait peut-être un doublon.</p><Button className="mt-2" disabled={busy} onClick={() => one(true)}>Ajouter quand même</Button></Notice>}
    {problem && <Failure message={problem} />}{done && <p role="status" className="text-sm text-good-ink">{done}</p>}
    <div className="flex flex-wrap items-center gap-3"><Button type="submit" variant="primary" busy={busy} disabled={!f.name.trim()}><UserPlus className="size-4" aria-hidden />Ajouter le client</Button>
      {file && <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-line bg-card px-3.5 text-sm font-medium focus-within:outline-2 hover:border-field hover:bg-hover">Importer un fichier CSV<input type="file" accept=".csv,text/csv" className="sr-only" disabled={busy} onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; if (x) list(x); }} /></label>}</div></form>;
}
