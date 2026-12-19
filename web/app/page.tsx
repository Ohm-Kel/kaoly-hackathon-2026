import Link from "next/link";
import { Orbit } from "@/lib/ui/Orbit";
import { ResetDemo } from "@/lib/ui/ResetDemo";
export default function Home() {
  return <main id="contenu" className="mx-auto grid max-w-[100rem] gap-10 px-4 pt-4 sm:px-6 lg:gap-2 lg:px-10 lg:pt-0">
    <Orbit><h1 className="text-[2.75rem] leading-none font-semibold tracking-[-0.045em] sm:text-6xl">Premier Passage</h1>
      <p className="mx-auto mt-4 max-w-xs text-[1.0625rem] leading-snug sm:max-w-none xl:text-xl">Avant la visite, un trajet utile. Après la visite, un travail payé.</p>
      <p className="mt-5 text-sm text-mute">Démonstration Brévane : choisissez un poste, sans mot de passe.</p>
      <p className="pointer-events-auto mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-medium"><Link className="inline-flex min-h-9 items-center underline underline-offset-4" href="/compte?creer">Créer un compte entreprise</Link><Link className="inline-flex min-h-9 items-center underline underline-offset-4" href="/compte">Se connecter</Link><Link className="inline-flex min-h-9 items-center underline underline-offset-4" href="/demo">Voir la vidéo</Link></p></Orbit>
    <div className="grid justify-items-center lg:justify-items-start"><ResetDemo /></div></main>;
}
