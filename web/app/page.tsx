import { ArrowRight, CalendarCheck, ClipboardList, FileCheck2, Smartphone } from "lucide-react";
import Link from "next/link";
import { IconTile } from "@/lib/ui/kit";
import { ResetDemo } from "@/lib/ui/ResetDemo";
const ROLES = [
  { href: "/lundi", who: "Direction", name: "Lundi", text: "Ce que la direction doit décider cette semaine.", icon: CalendarCheck, tone: "warn" as const },
  { href: "/regulation", who: "Régulation", name: "Interventions", text: "Vérifier que le trajet est utile, avant le départ.", icon: ClipboardList, tone: "brand" as const },
  { href: "/technicien", who: "Terrain", name: "Technicien", text: "Le travail du jour et le compte rendu, sur téléphone.", icon: Smartphone, tone: "violet" as const },
  { href: "/bureau", who: "Bureau", name: "Documents", text: "Les factures et devis à vérifier, puis à valider.", icon: FileCheck2, tone: "good" as const },
];
export default function Home() {
  return <main id="contenu" className="mx-auto grid max-w-5xl gap-8 px-4 py-8 sm:px-6 lg:py-16">
    <div><p className="w-fit rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary-ink">Un passage d'avance</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.03em] sm:text-[2.75rem] sm:leading-[1.1]">Avant la visite, un trajet utile.<br />Après la visite, un travail payé.</h1>
      <p className="mt-3 max-w-xl text-mute">Données de Brévane Froid &amp; Cuisine, exportées le 1er décembre 2026. Choisissez un poste, sans inscription.</p></div>
    <ul className="overflow-hidden rounded-2xl border border-line bg-card shadow-card">{ROLES.map(({ href, who, name, text, icon, tone }) => <li key={href} className="border-b border-line last:border-0">
      <Link href={href} className="group flex items-center gap-4 p-4 transition-colors hover:bg-primary-soft/50 focus-visible:-outline-offset-2 sm:p-5">
        <IconTile icon={icon} tone={tone} size="lg" />
        <span className="min-w-0 flex-1 sm:grid sm:grid-cols-[11rem_1fr] sm:items-center sm:gap-4"><span><b className="block font-semibold">{name}</b><span className="text-xs text-mute">{who}</span></span><span className="block text-sm text-mute">{text}</span></span>
        <ArrowRight className="size-4 shrink-0 text-mute transition group-hover:translate-x-1 group-hover:text-primary" aria-hidden /></Link></li>)}</ul>
    <ResetDemo /></main>;
}
