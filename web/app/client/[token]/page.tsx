import { notFound } from "next/navigation";
import { documents } from "@/lib/db/documents";
import { readClientToken } from "@/lib/session";
import { ClientAnswer } from "@/lib/ui/ClientAnswer";
import { Dot, Notice, titleClass } from "@/lib/ui/kit";
import { day, euros } from "@/lib/ui/labels";
export const dynamic = "force-dynamic";
export const metadata = { title: "Brévane Froid & Cuisine", robots: "noindex" };

/** What the customer sees: one document, no account. */
export default async function Client({ params }: { params: Promise<{ token: string }> }) {
  const id = readClientToken((await params).token), doc = id ? (await documents()).find((d) => d.draft.id === id && d.draft.status === "approved") : null;
  if (!doc) notFound();
  const { draft, visit } = doc, quote = draft.kind === "quote";
  return <main id="contenu" className="mx-auto grid w-full max-w-2xl gap-7 px-4 pt-7 sm:px-6 lg:pt-12">
    <header><h1 className={titleClass}>{quote ? "Votre devis" : "Votre facture"}<Dot /></h1><p className="mt-3 text-lg">{visit?.customer.name}</p></header>
    <section className="glass grid gap-5 rounded-3xl p-5 sm:p-8" aria-label="Détail">
      <p className="text-5xl leading-none font-semibold tracking-[-0.045em] tabular-nums sm:text-6xl">{euros(draft.totalHT ?? 0)} <span className="text-2xl font-normal tracking-normal">HT</span></p>
      {visit && <p className="text-mute">{quote ? "Suite à la visite" : "Intervention"} du {day(visit.date)}{visit.equipment && `, ${visit.equipment.type.toLowerCase()}`}</p>}
      <ul className="divide-y divide-line border-y border-line">{draft.lines.map((l, i) => <li key={i} className="flex justify-between gap-4 py-3"><span className="min-w-0 wrap-anywhere">{l.label}<span className="block text-sm text-mute">{l.detail}</span></span><span className="whitespace-nowrap tabular-nums">{euros(l.amount)}</span></li>)}</ul>
      {quote ? <ClientAnswer token={(await params).token} answer={draft.clientAnswer ?? null} /> : <Notice title="Document de démonstration">Le numéro officiel et la TVA sont ajoutés par le logiciel comptable de Brévane.</Notice>}</section>
  </main>;
}
