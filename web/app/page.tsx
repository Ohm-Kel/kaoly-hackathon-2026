import Link from "next/link";
import { ResetDemo } from "@/lib/ui/ResetDemo";
const ROLES = [
  ["/regulation", "Planning", "Vérifier que le trajet est utile, avant le départ."],
  ["/technicien", "Technicien", "Le travail du jour et le compte rendu, sur téléphone."],
  ["/bureau", "Bureau", "Les factures et devis à vérifier, puis à valider."],
  ["/lundi", "Lundi", "Ce que la direction doit décider."],
];
export default function Home() {
  return <main className="page"><h1>Avant la visite, un trajet utile.<br />Après la visite, un travail payé.</h1>
    <p className="mute">Données de Brévane Froid &amp; Cuisine, exportées le 1er décembre 2026. Choisissez un poste, sans inscription.</p>
    <div className="roles">{ROLES.map(([href, name, text]) => <Link className="card role" key={href} href={href}><b>{name}</b><span className="mute">{text}</span></Link>)}</div><ResetDemo /></main>;
}
