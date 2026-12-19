"use client";
import { BellRing, CalendarDays, FileText, LogOut, Plug, RefreshCw, Users, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { mayOpen, ROLES, type Session } from "../roles";
import { cn } from "./kit";
import { SessionProvider } from "./session";
import { LanguageButton } from "./Translate";

const LINKS: [string, string, LucideIcon][] = [["/lundi", "Lundi", CalendarDays], ["/regulation", "Interventions", Wrench], ["/bureau", "Documents", FileText], ["/relances", "Relances", BellRing], ["/clients", "Clients", Users], ["/connexions", "Connexions", Plug]];
/** On a phone, five long words would touch each other. */
const SHORT: Record<string, string> = { Interventions: "Visites", Documents: "Factures", Connexions: "Outils" };
export const Mark = () => <svg viewBox="0 0 48 34" className="h-7 w-10 shrink-0" fill="none" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
  <path d="M3 31l4.3-10.2Q9.3 16 14.5 16H19" /><path d="M19 31l4.1-10.2Q25 16 30.200 16H38q7 0 7-6.500T38 3H25.500Q18 3 15.500 9.500" /></svg>;

/** The same quiet header everywhere, and a dock with only the pages this person can open. The page reserves room at the bottom, so the dock never hides a control. */
export function Shell({ session, children }: { session: Session | null; children: React.ReactNode }) {
  const path = usePathname(), home = path === "/", customer = path.startsWith("/client/") || path.startsWith("/rapport/"), product = path === "/compte", out = home || path === "/connexion" || customer || product;
  const links = session && !out ? LINKS.filter(([href]) => mayOpen(session.role, href) && !(href === "/relances" && session.role === "direction")) : [];
  const dock = links.length > 1;
  return <SessionProvider value={session}><div className={cn("flex min-h-dvh flex-col", dock ? "pb-[calc(7.5rem+env(safe-area-inset-bottom))]" : "pb-[calc(2.5rem+env(safe-area-inset-bottom))]")} style={{ "--dock": dock ? "5.75rem" : "0.75rem" } as React.CSSProperties}>
    <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2">Aller au contenu</a>
    <header className="mx-auto w-full max-w-[100rem] px-4 sm:px-6 lg:px-10"><div className={cn("flex min-h-16 items-center justify-between gap-4 border-b", home ? "border-transparent" : "border-line")}>
      {customer ? <p className="text-sm text-mute">Envoyé avec Premier Passage</p> : <Link href="/" aria-label="Premier Passage, accueil" className="flex min-h-11 items-center gap-4 rounded-lg"><Mark />{!home && <span className={cn(session && !out && "max-sm:hidden", "border-l border-line pl-4 font-semibold tracking-[-0.015em]")}>Premier Passage</span>}</Link>}
      <div className="flex min-w-0 items-center gap-2 sm:gap-3"><LanguageButton />{session && !out ? <div className="flex min-w-0 items-center gap-3 text-sm"><p className="truncate font-medium">{session.name ?? ROLES[session.role].label}</p>
        {session.company ? <button type="button" onClick={() => fetch("/api/connexion", { method: "DELETE" }).then(() => location.assign("/compte"))} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border-l border-line pl-3 text-mute hover:text-ink"><LogOut className="size-3.5" aria-hidden />Se déconnecter</button>
        : <Link href="/" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border-l border-line pl-3 text-mute hover:text-ink"><RefreshCw className="size-3.5" aria-hidden />Changer de poste</Link>}</div>
        : !customer && !product && <p className={cn("text-right text-sm", !home && "max-sm:hidden")}>Brévane Froid &amp; Cuisine<span className="max-sm:hidden"> · 1 déc. 2026</span></p>}</div></div></header>
    <div className="min-w-0 flex-1">{children}</div>
    {dock && <nav aria-label="Écrans" className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-20 w-[calc(100%-1.5rem)] max-w-[31rem] -translate-x-1/2 rounded-full bg-[rgb(45_47_43/0.95)] px-3 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_14px_36px_rgb(35_37_34/0.3)] backdrop-blur-md sm:bottom-5 sm:px-5 print:hidden">
      <ul className="grid auto-cols-fr grid-flow-col">{links.map(([href, label, Icon]) => <li key={href}><Link href={href} aria-current={path === href ? "page" : undefined}
        className={cn("group relative grid min-h-16 content-center justify-items-center gap-1 rounded-2xl text-xs font-medium transition-colors focus-visible:-outline-offset-4 focus-visible:outline-mint sm:text-[0.8125rem]", path === href ? "text-mint" : "text-white/85 hover:text-white")}>
        <Icon className="size-5 transition-transform group-hover:-translate-y-0.5 motion-reduce:transform-none" strokeWidth={1.6} aria-hidden />{SHORT[label] ? <><span className="sm:hidden">{SHORT[label]}</span><span className="max-sm:hidden">{label}</span></> : label}
        {path === href && <span className="absolute bottom-1.5 h-0.5 w-8 rounded-full bg-mint" aria-hidden />}</Link></li>)}</ul></nav>}
  </div></SessionProvider>;
}
