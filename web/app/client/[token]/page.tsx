import { notFound } from "next/navigation";
import { documents } from "@/lib/db/documents";
import { ReportError } from "@/lib/db/reports";
import { clientDocument } from "@/lib/org";
import { AccessError, readClientToken } from "@/lib/session";
import { ClientAnswer } from "@/lib/ui/ClientAnswer";
import { Dot, Notice, titleClass } from "@/lib/ui/kit";
import { day, euros } from "@/lib/ui/labels";
export const dynamic = "force-dynamic";
export const metadata = { title: "Votre document", robots: "noindex" };

/** What the customer sees: one document, no account. */
async function find(id: string | null) {
  if (id?.startsWith("ORG-")) {
    const found = await clientDocument(id).catch((e) => { if (e instanceof ReportError || e instanceof AccessError) return null; throw e; });
    return found && { company: found.company, customer: found.client, date: found.date, about: found.subject, quote: found.doc.key === "devis", totalHT: found.doc.totalHT, lines: found.doc.lines, answer: found.doc.clientAnswer };
  }
  const doc = id ? (await documents()).find((d) => d.draft.id === id && d.draft.status === "approved") : null;
  return doc ? { company: "Brévane Froid & Cuisine", customer: doc.visit?.customer.name, date: doc.visit?.date, about: doc.visit?.equipment?.type.toLowerCase(), quote: doc.draft.kind === "quote", totalHT: doc.draft.totalHT, lines: doc.draft.lines, answer: doc.draft.clientAnswer } : null;
}
export default async function Client({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, doc = await find(readClientToken(token));
  if (!doc) notFound();
  const { quote } = doc;
  return <main id="contenu" className="mx-auto grid w-full max-w-2xl gap-7 px-4 pt-7 sm:px-6 lg:pt-12">
    <header><p className="mb-4 font-semibold">{doc.company}</p><h1 className={titleClass}>{quote ? "Votre devis" : "Votre facture"}<Dot /></h1><p className="mt-3 text-lg">{doc.customer}</p></header>
    <section className="glass grid gap-5 rounded-3xl p-5 sm:p-8" aria-label="Détail">
      <p className="text-5xl leading-none font-semibold tracking-[-0.045em] tabular-nums sm:text-6xl">{euros(doc.totalHT ?? 0)} <span className="text-2xl font-normal tracking-normal">HT</span></p>
      {doc.date && <p className="text-mute">{quote ? "Suite à la visite" : "Intervention"} du {day(doc.date)}{doc.about && `, ${doc.about}`}</p>}
      <ul className="divide-y divide-line border-y border-line">{doc.lines.map((l, i) => <li key={i} className="flex justify-between gap-4 py-3"><span className="min-w-0 wrap-anywhere">{l.label}<span className="block text-sm text-mute">{l.detail}</span></span><span className="whitespace-nowrap tabular-nums">{euros(l.amount)}</span></li>)}</ul>
      {quote ? <ClientAnswer token={token} company={doc.company} answer={doc.answer ?? null} /> : <Notice title="Document de démonstration">Le numéro officiel et la TVA sont ajoutés par le logiciel comptable de l'entreprise.</Notice>}</section>
  </main>;
}
