"use client";
import { ArrowLeft, Check, Send } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { LateLetter } from "@/lib/relances";
import { useSession } from "@/lib/ui/session";
import { call, useApi } from "@/lib/ui/api";
import { Badge, Button, buttonClass, cn, Failure, Loading, Notice, Page } from "@/lib/ui/kit";
import { euros } from "@/lib/ui/labels";
type Letter = LateLetter & { sentAt: string | null };
export default function Reminders() {
  const { data, error, reload } = useApi<{ mail: boolean; letters: Letter[] }>("/api/relances"), home = useSession()?.role === "direction" ? "/lundi" : "/bureau";
  const [open, setOpen] = useState<string | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null);
  const letters = data?.letters ?? [], now = letters.find((l) => l.customerId === open) ?? letters.find((l) => !l.sentAt) ?? letters[0], done = letters.filter((l) => l.sentAt);
  async function send(l: Letter) {
    setBusy(true); setProblem(null); setOpen(l.customerId);
    try { await call("/api/relances", { customerId: l.customerId }); reload(); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  const following = now && letters.find((l) => !l.sentAt && l.customerId !== now.customerId);
  return <Page stacked title="Relances" lead={data ? `${euros(letters.reduce((s, l) => s + l.totalTTC, 0))} TTC à encaisser chez ${letters.length} clients` : "Factures en retard"} intro="Les clients de Paris qui doivent le plus, sans relance enregistrée au 1er décembre 2026. Une lettre par client, relue avant de partir.">
    {(error || problem) && <Failure message={(problem ?? error)!} retry={error ? reload : undefined} />}{!data && !error && <Loading label="Chargement des relances" />}
    {now && <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <section className="glass min-w-0 rounded-3xl p-3 max-lg:order-2" aria-label="Clients à relancer"><p className="px-3 py-2 font-semibold">{done.length} sur {letters.length} envoyées</p><ul className="grid grid-cols-1 gap-1">{letters.map((l) => <li key={l.customerId}><button type="button" aria-current={l === now ? "true" : undefined} onClick={() => { setOpen(l.customerId); setProblem(null); if (!matchMedia("(min-width: 1024px)").matches) scrollTo({ top: 0, behavior: "smooth" }); }} className={cn("flex w-full items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 text-left", l === now ? "border-accent bg-card" : "border-transparent hover:bg-card/70")}><span className="min-w-0"><span className="block truncate font-medium">{l.customer}</span><span className="text-sm text-mute">{l.days} jours de retard{l.count > 1 && `, ${l.count} factures`}</span></span><span className="shrink-0 text-right text-sm font-semibold tabular-nums">{euros(l.totalTTC)}{l.sentAt && <Check className="ml-auto size-4 text-good" aria-label="Envoyée" />}</span></button></li>)}</ul></section>
      <article className="glass grid min-w-0 gap-5 rounded-3xl p-5 max-lg:order-1 sm:p-8 lg:sticky lg:top-4"><header className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-2xl font-semibold tracking-[-0.03em] wrap-anywhere sm:text-3xl">{now.customer}</h2><p className="text-mute">{now.customerId}</p></div><Badge tone={now.sentAt ? "good" : now.firm ? "warn" : "neutral"}>{now.sentAt ? "Envoyée" : now.firm ? "Relance ferme" : "Premier rappel"}</Badge></header>
        <div className="grid gap-4 rounded-2xl border border-line bg-card p-5 wrap-anywhere"><p className="border-b border-line pb-3 font-semibold">{now.subject}</p>{now.body.map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>
        {now.sentAt ? <><Notice tone="good" role="status" title="Relance envoyée">Démonstration : elle part dans la boîte client de démonstration, jamais chez un vrai client.</Notice>{following && <div><Button variant="primary" onClick={() => setOpen(following.customerId)}>Lettre suivante</Button></div>}</>
          : <><p className="text-sm text-mute">Vérifiez d'abord qu'aucun litige n'est ouvert avec ce client.</p><div><Button variant="primary" size="touch" busy={busy} disabled={!data!.mail} onClick={() => send(now)}><Send className="size-4" aria-hidden />Envoyer la relance</Button></div>{!data!.mail && <p className="text-sm text-mute">Le courriel n'est pas configuré.</p>}</>}</article></div>}
    <div><Link className={buttonClass()} href={home}><ArrowLeft className="size-4" aria-hidden />Retour</Link></div></Page>;
}
