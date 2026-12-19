"use client";
import { Check, Copy, KeyRound, Play, Trash2, X } from "lucide-react";
import { useState } from "react";
import { call, useApi } from "@/lib/ui/api";
import { ImportPlanning } from "@/lib/ui/ImportPlanning";
import { Badge, Button, Disclosure, Failure, Field, inputClass, Loading, Notice, Page } from "@/lib/ui/kit";
import { RulesForm } from "@/lib/ui/RulesForm";
import type { Rules } from "@/lib/types";
import { Sphere } from "@/lib/ui/Sphere";
interface Key { id: string; name: string; hint: string; createdAt: string }
interface Data { codes: { name: string; branch: string; code: string }[]; strictCodes: boolean; snapshotDate: string; sources: { branch: string; tool: string; what: string; rows: number }[]; keys: Key[]; rules: Rules; services: Record<"voice" | "phone" | "mail", boolean> }
const SERVICE = { voice: "Assistant vocal", phone: "Appel au téléphone", mail: "Courriel au bureau" };
const ROUTES: [string, string, string][] = [
  ["GET", "/api/v1/visits", "Les visites prévues, avec notre avis sur chacune"],
  ["POST", "/api/v1/clients", "Envoyer un nouveau client, ou jusqu'à 100 à la fois"],
  ["POST", "/api/v1/visits", "Planifier une visite pour un nouveau client"],
  ["POST", "/api/v1/visits/check", "Cette visite est-elle encore utile ?"],
  ["POST", "/api/v1/reports", "Envoyer un compte rendu, recevoir la facture à valider"],
  ["GET", "/api/v1/documents", "Les factures et devis validés, pour la comptabilité"]];
const ADDRESS = "https://premier-passage.vercel.app";
const CURL = `curl -X POST ${ADDRESS}/api/v1/visits/check \\\n  -H "Authorization: Bearer VOTRE_CLE" \\\n  -H "Content-Type: application/json" \\\n  -d '{"client":"CLI-10644","part":"COMP-KAL-114","date":"2026-12-01"}'`;
const EXAMPLE = JSON.stringify({ client: "CLI-10644", part: "COMP-KAL-114", date: "2026-12-01" }, null, 2);
const panel = "glass grid min-w-0 content-start gap-5 rounded-3xl p-5 sm:p-8";
const heading = "text-2xl font-semibold tracking-[-0.03em] sm:text-3xl";

export default function Connections() {
  const { data, error, reload } = useApi<Data>("/api/connexions");
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<(Key & { key: string }) | null>(null);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(EXAMPLE);
  const [testKey, setTestKey] = useState("");
  const [answer, setAnswer] = useState<{ status: number; text: string } | null>(null);
  const [trying, setTrying] = useState(false);
  const run = async (work: () => Promise<void>) => { setBusy(true); setProblem(null); try { await work(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); } };
  const create = () => run(async () => { const k = await call<Key & { key: string }>("/api/connexions/cles", { name }); setFresh(k); setTestKey(k.key); setCopied(false); setName(""); reload(); });
  const revoke = (id: string) => run(async () => { const res = await fetch(`/api/connexions/cles/${id}`, { method: "DELETE" }); if (!res.ok) throw new Error("La clé n'a pas pu être supprimée"); if (fresh?.id === id) setFresh(null); reload(); });
  async function attempt() { // exactly what another system would send
    setTrying(true); setAnswer(null);
    try {
      const res = await fetch("/api/v1/visits/check", { method: "POST", headers: { authorization: `Bearer ${testKey.trim()}`, "content-type": "application/json" }, body: asked });
      setAnswer({ status: res.status, text: JSON.stringify(await res.json(), null, 2) });
    } catch { setAnswer({ status: 0, text: "Pas de réponse du serveur" }); } finally { setTrying(false); }
  }
  return <Page stacked title="Connexions" lead="Brévane garde ses outils" intro="Premier Passage lit les données de l'entreprise, puis rend les factures validées. Trois façons de se brancher : les exports, un fichier, ou l'API.">
    {(error || problem) && <Failure message={(problem ?? error)!} retry={error ? reload : undefined} />}
    {!data && !error && <Loading label="Chargement des connexions" />}
    {data && <>
      <section aria-labelledby="src" className={`${panel} relative`}><Sphere name="interventions" eager className="absolute! -top-12 right-6 w-24 max-sm:hidden lg:w-32" />
        <div className="sm:pr-36"><h2 id="src" className={heading}>Déjà branché</h2><p className="mt-1 text-mute">Exports du {new Date(`${data.snapshotDate}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ")}. La lecture en direct de ces outils demande l'accord de leurs éditeurs : elle n'est pas encore faite.</p></div>
        <ul className="grid gap-x-8 border-t border-line sm:grid-cols-2 xl:grid-cols-3">{data.sources.map((s) => <li key={s.branch + s.tool + s.what} className="flex items-baseline justify-between gap-3 border-b border-line py-3"><span><b className="font-semibold">{s.tool}</b> <span className="text-mute">{s.branch}, {s.what.toLowerCase()}</span></span><span className="font-semibold tabular-nums">{s.rows.toLocaleString("fr-FR")}</span></li>)}</ul>
        <ul className="flex flex-wrap gap-2.5">{(Object.keys(SERVICE) as (keyof typeof SERVICE)[]).map((k) => <li key={k}><Badge tone={data.services[k] ? "good" : "neutral"} icon={data.services[k] ? Check : X}>{SERVICE[k]} : {data.services[k] ? "configuré" : "non configuré"}</Badge></li>)}</ul></section>
      <section aria-labelledby="rules" className={panel}><div><h2 id="rules" className={heading}>Qui est prévenu, et quand</h2><p className="mt-1 text-mute">Le technicien est appelé, le bureau et la présidente reçoivent un courriel, le client reçoit le document validé. Dans cette démonstration, tous ces messages vont à l'équipe, jamais aux contacts du fichier.</p></div><RulesForm rules={data.rules} /></section>
      <section aria-labelledby="codes" className={panel}><div><h2 id="codes" className={heading}>Codes des techniciens</h2><p className="mt-1 text-mute">Chaque technicien choisit son nom et entre son code, une fois par appareil.{!data.strictCodes && " Dans cette démonstration, n'importe quels 5 chiffres fonctionnent."}</p></div>
        <Disclosure label={`Voir les ${data.codes.length} codes`}><ul className="grid gap-x-8 border-t border-line sm:grid-cols-2 xl:grid-cols-3">{data.codes.map((c) => <li key={c.name + c.branch} className="flex items-baseline justify-between gap-3 border-b border-line py-2.5"><span>{c.name} <span className="text-mute">{c.branch}</span></span><b className="font-mono font-semibold tabular-nums">{c.code}</b></li>)}</ul></Disclosure></section>
      <section aria-labelledby="file" className={panel}><div><h2 id="file" className={heading}>Déposer un fichier</h2><p className="mt-1 text-mute">L'assistant reconnaît les colonnes, vous confirmez, et chaque visite est comparée à l'historique de Brévane.</p>
        <div className="mt-4 grid gap-5 sm:grid-cols-2"><div><h3 className="font-semibold">Votre planning est dans Excel ?</h3><ol className="mt-1 grid list-decimal gap-1 pl-5 text-sm"><li>Ouvrez-le, puis Fichier, Enregistrer sous.</li><li>Choisissez le format <b className="font-medium">CSV (séparateur : point-virgule)</b>.</li><li>Déposez le fichier ici. Refaites-le quand le planning change : Excel n'est pas relié en direct.</li></ol></div>
          <div><h3 className="font-semibold">Les colonnes</h3><p className="mt-1 text-sm"><b className="font-medium">Obligatoire :</b> le code du client. <b className="font-medium">Pour un avis précis :</b> la date, la pièce attendue et le type de visite. Le numéro de visite est utile pour s'y retrouver.</p><a className="mt-1 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href="/modele-planning.csv" download>Télécharger le modèle à remplir</a></div></div></div><ImportPlanning /></section>
      <section aria-labelledby="api" className={panel}><div><h2 id="api" className={heading}>Brancher un logiciel</h2><p className="mt-1 text-mute">Une clé par logiciel. Il pose ses questions à Premier Passage et récupère les documents validés, sans ressaisie.</p></div>
        <div className="grid min-w-0 gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="grid min-w-0 content-start gap-4"><form className="grid grid-cols-[1fr_auto] items-end gap-3" onSubmit={(e) => { e.preventDefault(); create(); }}><Field label="Nom du logiciel"><input className={inputClass} maxLength={60} placeholder="Sage, EBP…" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Button type="submit" variant="primary" className="min-h-11" busy={busy} disabled={!name.trim()}><KeyRound className="size-4" aria-hidden />Créer une clé</Button></form>
            {fresh && <Notice tone="good" role="status" title={`Clé créée pour ${fresh.name}`}><p>Copiez-la maintenant : elle ne sera plus affichée.</p><p className="mt-2 rounded-lg bg-card p-2.5 font-mono text-xs text-ink">{fresh.key}</p>
              <Button className="mt-2" onClick={() => navigator.clipboard.writeText(fresh.key).then(() => setCopied(true), () => setProblem("Copie impossible : sélectionnez la clé à la main"))}>{copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{copied ? "Copiée" : "Copier"}</Button></Notice>}
            {data.keys.length > 0 ? <ul className="divide-y divide-line border-y border-line">{data.keys.map((k) => <li key={k.id} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1 wrap-anywhere"><b className="font-medium">{k.name}</b><span className="block text-sm text-mute">se termine par {k.hint}, créée le {new Date(k.createdAt).toLocaleDateString("fr-FR")}</span></span><Button variant="ghost" size="icon" disabled={busy} aria-label={`Supprimer la clé ${k.name}`} onClick={() => revoke(k.id)}><Trash2 className="size-4" aria-hidden /></Button></li>)}</ul> : <p className="text-sm text-mute">Aucune clé pour l'instant.</p>}
            <div><h3 className="text-lg font-semibold tracking-[-0.02em]">Comment s'identifier</h3><ol className="mt-1 grid list-decimal gap-1 pl-5 text-sm"><li>Créez une clé ci-dessus et gardez-la sur votre serveur, jamais dans une page web.</li><li>Envoyez-la à chaque demande : <code className="font-mono text-xs">Authorization: Bearer VOTRE_CLE</code></li><li>Une clé supprimée cesse de fonctionner tout de suite. Une clé absente ou fausse reçoit la réponse 401.</li></ol></div>
            <div><h3 className="text-lg font-semibold tracking-[-0.02em]">Pour la comptabilité</h3><p className="mt-1 text-sm">Les factures et devis validés, dans un fichier CSV : il s'ouvre dans Excel et peut s'importer dans Sage ou EBP. Votre logiciel peut aussi le prendre seul : <code className="font-mono text-xs wrap-anywhere">/api/v1/documents?format=csv</code></p><a className="mt-1 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href="/api/documents/export" download>Télécharger les documents validés</a></div>
            <div><h3 className="pb-2 text-lg font-semibold tracking-[-0.02em]">Les six adresses</h3><ul className="grid gap-3 text-sm">{ROUTES.map(([m, path, text]) => <li key={path}><code className="font-mono text-xs font-semibold wrap-anywhere">{m} {path}</code><span className="block text-mute">{text}</span></li>)}</ul></div></div>
          <div className="grid min-w-0 content-start gap-4"><h3 className="text-lg font-semibold tracking-[-0.02em]">Exemple complet</h3><pre tabIndex={0} aria-label="Exemple de demande" className="overflow-x-auto rounded-xl border border-line bg-card p-3 font-mono text-xs">{CURL}</pre>
            <h3 className="text-lg font-semibold tracking-[-0.02em]">Essayer : cette visite est-elle utile ?</h3>
            <Field label="Clé"><input className={`${inputClass} font-mono sm:text-xs!`} autoComplete="off" spellCheck={false} placeholder="Créez une clé, elle se place ici" value={testKey} onChange={(e) => setTestKey(e.target.value)} /></Field>
            <Field label="Question envoyée"><textarea className={`${inputClass} py-2.5 font-mono sm:text-xs!`} rows={5} spellCheck={false} value={asked} onChange={(e) => setAsked(e.target.value)} /></Field>
            <div><Button variant="primary" busy={trying} disabled={!testKey.trim()} onClick={attempt}><Play className="size-4" aria-hidden />Envoyer</Button></div>
            {answer && <div role="status" className="grid min-w-0 gap-2"><Badge tone={answer.status === 200 ? "good" : "bad"}>Réponse {answer.status}</Badge><pre tabIndex={0} aria-label="Réponse de l'API" className="max-h-80 overflow-auto rounded-xl border border-line bg-card p-3 font-mono text-xs whitespace-pre-wrap wrap-anywhere">{answer.text}</pre></div>}</div></div></section></>}
  </Page>;
}
