"use client";
import { CalendarCheck, ClipboardList, FileCheck2, Menu, PanelLeftClose, PanelLeftOpen, Smartphone, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "./kit";

const LINKS: [string, string, LucideIcon][] = [["/lundi", "Lundi", CalendarCheck], ["/regulation", "Interventions", ClipboardList], ["/technicien", "Technicien", Smartphone], ["/bureau", "Documents", FileCheck2]];
const Mark = () => <svg viewBox="0 0 28 28" className="size-7 shrink-0" aria-hidden><rect width="28" height="28" rx="7" fill="#4f46e5" /><path d="M7.5 14.5l4 4 9-9.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Desktop: a side rail that folds to icons. Tablet: links in the top bar. Phone: one menu button, so the technician keeps the whole screen. */
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [folded, setFolded] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => { try { setFolded(localStorage.getItem("pp-rail") === "1"); } catch { /* private browsing: keep the default */ } }, []);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    addEventListener("keydown", close); return () => removeEventListener("keydown", close);
  }, [menu]);
  const fold = () => { setFolded(!folded); try { localStorage.setItem("pp-rail", folded ? "0" : "1"); } catch { /* same */ } };
  const link = ([href, label, Icon]: (typeof LINKS)[number], rail = false) => <Link key={href} href={href} title={rail && folded ? label : undefined} aria-current={path === href ? "page" : undefined}
    className={cn("group relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors", path === href ? "bg-primary-soft text-primary-ink" : "text-mute hover:bg-canvas hover:text-ink", rail && folded && "justify-center px-0")}>
    {rail && path === href && <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-primary" aria-hidden />}
    <Icon className={cn("size-4.5 shrink-0 transition-colors", path === href ? "text-primary" : "group-hover:text-primary")} aria-hidden /><span className={cn(rail && folded && "sr-only")}>{label}</span></Link>;
  return <div className="lg:flex">
    <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2">Aller au contenu</a>
    <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-card p-3 transition-[width] lg:flex", folded ? "w-16" : "w-60")}>
      <Link href="/" className={cn("mb-5 flex min-h-10 items-center gap-2.5 rounded-lg", folded ? "justify-center" : "px-1.5")}><Mark />
        <span className={cn(folded && "sr-only")}><span className="block text-[0.9375rem] leading-tight font-semibold tracking-[-0.01em]">Premier Passage</span><span className="block text-xs text-mute">Brévane Froid &amp; Cuisine</span></span></Link>
      <nav aria-label="Écrans" className="grid gap-1">{LINKS.map((l) => link(l, true))}</nav>
      <button type="button" onClick={fold} aria-expanded={!folded} className={cn("mt-auto flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm text-mute transition-colors hover:bg-canvas hover:text-ink", folded && "justify-center px-0")}>
        {folded ? <PanelLeftOpen className="size-4.5" aria-hidden /> : <PanelLeftClose className="size-4.5" aria-hidden />}<span className={cn(folded && "sr-only")}>{folded ? "Déplier le menu" : "Replier le menu"}</span></button>
    </aside>
    <header className="sticky top-0 z-20 border-b border-line bg-card lg:hidden"><div className="flex min-h-14 items-center gap-2 px-4 sm:px-6">
      <Link href="/" className="mr-auto flex min-h-11 items-center gap-2.5 rounded-lg font-semibold"><Mark />Premier Passage</Link>
      <nav aria-label="Écrans" className="hidden gap-1 md:flex">{LINKS.map((l) => link(l))}</nav>
      <button type="button" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="menu" aria-label="Menu" className="grid size-11 place-items-center rounded-lg text-mute hover:bg-canvas hover:text-ink md:hidden">{menu ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}</button></div>
      {menu && <nav id="menu" aria-label="Écrans" className="grid animate-enter gap-1 border-t border-line p-3 md:hidden">{LINKS.map((l) => link(l))}</nav>}
    </header>
    <div className="min-w-0 flex-1">{children}</div>
  </div>;
}
