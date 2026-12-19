import { headers } from "next/headers";
import { knowsBrevane, shownPassword } from "@/lib/session";
import Link from "next/link";
import { Orbit } from "@/lib/ui/Orbit";
export default async function Home() {
  const known = knowsBrevane(new Request("http://x", { headers: { cookie: (await headers()).get("cookie") ?? "" } })), demo = shownPassword();
  return <main id="contenu" className="mx-auto grid max-w-[100rem] gap-10 px-4 pt-4 sm:px-6 lg:gap-2 lg:px-10 lg:pt-0">
    <Orbit known={known}><h1 className="text-[2.75rem] leading-none font-semibold tracking-[-0.045em] sm:text-6xl">Premier Passage</h1>
      <p className="mx-auto mt-4 max-w-xs text-[1.0625rem] leading-snug sm:max-w-none xl:text-xl">Avant la visite, un trajet utile. Après la visite, un travail payé.</p>
      <p className="mt-5 text-sm text-mute">{known ? "Connecté à Brévane : choisissez un poste." : demo ? <>Démonstration : entreprise <b className="text-ink">Brévane</b>, mot de passe <b className="font-mono text-ink">{demo}</b></> : "Choisissez un poste, puis connectez-vous."}</p>
      <p className="pointer-events-auto mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-medium"><Link className="inline-flex min-h-9 items-center underline underline-offset-4" href="/compte?creer">Créer un compte entreprise</Link><Link className="inline-flex min-h-9 items-center underline underline-offset-4" href="/compte">Se connecter</Link><Link className="inline-flex min-h-9 items-center underline underline-offset-4" href="/demo">Voir la vidéo</Link></p></Orbit></main>;
}
