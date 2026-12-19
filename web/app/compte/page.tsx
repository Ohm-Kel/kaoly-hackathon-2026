"use client";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { call, useApi } from "@/lib/ui/api";
import { Button, Dot, Failure, Field, inputClass, Notice, titleClass } from "@/lib/ui/kit";
const big = `${inputClass} min-h-12 sm:text-base!`;
const EMPTY = { name: "", password: "", ceo: "", office: "", sites: "", hour: "", travel: "" };
const amount = (s: string) => Number(s.replace(",", ".").replace(/\s/g, ""));

/** The front door of a customer of Premier Passage: sign in, or open an account. */
export default function Account() {
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const demo = useApi<{ demo: string | null }>("/api/compte/connexion").data?.demo;
  const [next, setNext] = useState<string | null>(null); // the page they wanted, only ever one of Brévane's posts
  useEffect(() => {
    const q = new URLSearchParams(location.search), to = q.get("suite");
    setCreating(q.has("creer"));
    if (to === "/connexion" || to?.startsWith("/connexion?")) { setNext(to); setF((x) => ({ ...x, name: "Brévane" })); }
  }, []);
  const input = (key: keyof typeof EMPTY, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => <input className={big} name={key} required value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...more} />;
  async function send() {
    setBusy(true); setProblem(null);
    try {
      const { name, password } = f;
      const { home } = await call<{ home: string }>(creating ? "/api/compte" : "/api/compte/connexion", creating
        ? { name, password, ceo: f.ceo, office: f.office, sites: f.sites.split(",").map((s) => s.trim()).filter(Boolean), hour: amount(f.hour), travel: amount(f.travel) } : { name, password });
      location.assign(home === "/connexion" && next ? next : home);
    } catch (e) { setProblem((e as Error).message); setBusy(false); }
  }
  const flip = () => { setCreating(!creating); setProblem(null); };
  return <main id="contenu" className="mx-auto grid w-full max-w-2xl gap-8 px-4 pt-7 sm:px-6 lg:pt-12">
    <header><h1 className={titleClass}>{creating ? "Créer un compte" : "Se connecter"}<Dot /></h1>
      <p className="mt-3 flex items-center gap-3.5 text-lg"><span className="h-0.5 w-9 shrink-0 rounded-full bg-accent" aria-hidden />{creating ? "L'espace privé de votre entreprise" : "Le compte de votre entreprise"}</p></header>
    {!creating && demo && <Notice title="Compte de démonstration"><p>Entreprise <b>Brévane</b>, mot de passe <b className="font-mono">{demo}</b></p><Button className="mt-2" onClick={() => setF({ ...f, name: "Brévane", password: demo })}>Remplir pour moi</Button></Notice>}
    <form className="glass grid gap-5 rounded-3xl p-5 sm:p-8" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <Field label="Nom de l'entreprise">{input("name", { autoComplete: "organization", maxLength: 60 })}</Field>
      <Field label="Mot de passe" hint={creating ? "8 caractères au minimum" : undefined}>{input("password", { type: "password", autoComplete: creating ? "new-password" : "current-password", minLength: creating ? 8 : undefined })}</Field>
      {creating && <>
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <Field label="E-mail de la direction" hint="Prévenue quand un document attend trop longtemps">{input("ceo", { type: "email" })}</Field>
          <Field label="E-mail du bureau" hint="Reçoit les factures et devis à valider">{input("office", { type: "email" })}</Field>
          <Field label="Prix d'une heure de travail, en euros HT">{input("hour", { inputMode: "decimal", pattern: "[0-9 ]+([.,][0-9]{1,2})?" })}</Field>
          <Field label="Prix du déplacement, en euros HT">{input("travel", { inputMode: "decimal", pattern: "[0-9 ]+([.,][0-9]{1,2})?" })}</Field></div>
        <Field label="Vos agences" hint="Séparées par une virgule. Laissez vide si vous n'en avez qu'une">{input("sites", { required: false, placeholder: "Paris, Lyon", maxLength: 300 })}</Field>
        <p className="text-sm text-mute">Pendant la démonstration, les e-mails partent dans les boîtes de démonstration de Premier Passage, jamais aux adresses saisies ici. N'entrez pas de vraies données de clients.</p></>}
      {problem && <Failure message={problem} />}
      <Button type="submit" variant="primary" size="touch" busy={busy}>{creating ? "Créer le compte" : "Se connecter"}<ArrowRight className="size-4" aria-hidden /></Button></form>
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><Button onClick={flip}>{creating ? "J'ai déjà un compte" : "Créer un compte entreprise"}</Button>
      {!creating && <p className="text-mute">Une seule fois par appareil : il reste ensuite connecté.</p>}</div>
  </main>;
}
