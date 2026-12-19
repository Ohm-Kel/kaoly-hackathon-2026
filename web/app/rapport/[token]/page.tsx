import { notFound } from "next/navigation";
import { ReportError } from "@/lib/db/reports";
import { reportPage } from "@/lib/org";
import { AccessError, readReportToken } from "@/lib/session";
import { JobReportForm } from "@/lib/ui/JobReportForm";
import { Dot, Facts, titleClass } from "@/lib/ui/kit";
import { day } from "@/lib/ui/labels";
export const dynamic = "force-dynamic";
export const metadata = { title: "Compte rendu", robots: "noindex" };
/** What the technician of a company opens: one visit, no account. */
export default async function Report({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, id = readReportToken(token);
  const p = id ? await reportPage(id).catch((e) => { if (e instanceof ReportError || e instanceof AccessError) return null; throw e; }) : null;
  if (!p) notFound();
  return <main id="contenu" className="mx-auto grid w-full max-w-2xl gap-7 px-4 pt-7 sm:px-6 lg:pt-12">
    <header><p className="mb-4 font-semibold">{p.company}</p><h1 className={titleClass}>Compte rendu<Dot /></h1><p className="mt-3 text-lg">{p.client}</p></header>
    <Facts items={[["Travail", p.job.subject], ["Problème", p.job.problem], ["Jour", day(p.job.date) + (p.job.slot ? `, ${p.job.slot}` : "")], ["Adresse", p.address], ["Téléphone", p.phone], ["Technicien", p.tech]]} />
    <JobReportForm token={token} items={p.items} initial={p.job.report} locked={p.job.docs.some((d) => d.status === "approved")} /></main>;
}
