"use client";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { DEMO_ROLES, isPage, ROLES, rolesFor, type Role } from "@/lib/roles";
import { useApi } from "@/lib/ui/api";
import { Button, cn, Dot, Failure, Field, inputClass, Notice, titleClass } from "@/lib/ui/kit";
import { enter, useSession } from "@/lib/ui/session";
import { Sphere, type SphereName } from "@/lib/ui/Sphere";
const BALL: Partial<Record<Role, SphereName>> = { direction: "lundi", regulation: "interventions", technicien: "technicien", bureau: "documents" };

export default function SignIn() {
  const session = useSession();
  const [asked, setAsked] = useState<{ next: string | null; role: Role | null }>({ next: null, role: null });
  const [tech, setTech] = useState(""), [code, setCode] = useState("");
  const [busy, setBusy] = useState<Role | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { data, error, reload } = useApi<{ technicians: { id: string; name: string; branch: string }[]; strict: boolean }>("/api/connexion");
  useEffect(() => {
    const q = new URLSearchParams(location.search), to = q.get("suite"), role = q.get("role");
    // Only our own pages: never an address from outside.
    const url = to?.startsWith("/") ? new URL(to, location.origin) : null, next = url?.origin === location.origin && isPage(url.pathname) ? url.pathname + url.search : null;
    setAsked({ next, role: role && (DEMO_ROLES as string[]).includes(role) ? role as Role : null });
  }, []);
  const roles = asked.next ? rolesFor(asked.next.split("?")[0]) : asked.role ? [asked.role] : DEMO_ROLES;
  async function go(role: Role) {
    setBusy(role); setProblem(null);
    try { await enter(role, asked.next ?? ROLES[role].home, role === "technicien" ? tech : undefined, code); } catch (e) { setProblem((e as Error).message); setBusy(null); }
  }
  return <main id="contenu" className="mx-auto grid w-full max-w-3xl gap-8 px-4 pt-7 sm:px-6 lg:pt-12">
    <header><h1 className={titleClass}>Connexion<Dot /></h1>
      <p className="mt-3 flex items-center gap-3.5 text-lg"><span className="h-0.5 w-9 shrink-0 rounded-full bg-accent" aria-hidden />Chacun voit seulement son travail</p></header>
    {asked.next && session && <Notice icon={LockKeyhole} title={`Le poste « ${ROLES[session.role].label} » n'ouvre pas cette page`}>Choisissez un poste qui y a accès.</Notice>}
    {(error || problem) && <Failure message={(problem ?? error)!} retry={error ? reload : undefined} />}
    <ul className="grid gap-4">{roles.map((role) => <li key={role} className="glass flex flex-wrap items-center gap-x-6 gap-y-4 rounded-3xl p-5 sm:p-6">
      <Sphere name={BALL[role] ?? "documents"} eager className="w-16 shrink-0 sm:w-20" />
      <div className="min-w-0 flex-1 basis-40"><h2 className="text-2xl font-semibold tracking-[-0.03em]">{ROLES[role].label}</h2><p className="text-mute">{ROLES[role].text}</p></div>
      {role === "technicien" ? <form className="grid w-full gap-3 sm:grid-cols-[1fr_11rem_auto] sm:items-start" onSubmit={(e) => { e.preventDefault(); go(role); }}>
        <Field label="Votre nom"><select className={cn(inputClass, "min-h-12 sm:text-base!")} value={tech} disabled={!data} onChange={(e) => setTech(e.target.value)}><option value="">{data ? "Choisir un nom" : "Chargement…"}</option>{data?.technicians.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.branch})</option>)}</select></Field>
        <Field label="Votre code" hint={data && !data.strict ? "Démonstration : 5 chiffres au choix" : "5 chiffres, donnés par le bureau"}><input className={cn(inputClass, "min-h-12 tracking-[0.3em] tabular-nums sm:text-base!")} inputMode="numeric" autoComplete="off" maxLength={5} placeholder="•••••" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 5))} /></Field>
        <Button type="submit" variant="primary" size="touch" className="sm:mt-[1.625rem]" busy={busy === role} disabled={!tech || code.length !== 5 || busy !== null}>Entrer<ArrowRight className="size-4" aria-hidden /></Button></form>
        : <Button variant="primary" size="touch" busy={busy === role} disabled={busy !== null} aria-label={`Entrer : ${ROLES[role].label}`} onClick={() => go(role)}>Entrer<ArrowRight className="size-4" aria-hidden /></Button>}</li>)}</ul>
    <p className="text-sm text-mute">Cet appareil reste connecté à Brévane : le mot de passe n'est plus demandé. <button type="button" className="min-h-9 font-medium text-ink underline underline-offset-2" onClick={() => fetch("/api/connexion", { method: "DELETE" }).then(() => location.assign("/compte"), () => setProblem("Pas de réponse du serveur"))}>Se déconnecter de Brévane</button></p>
  </main>;
}
