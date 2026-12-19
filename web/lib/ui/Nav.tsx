"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const LINKS = [["/regulation", "Planning"], ["/technicien", "Technicien"], ["/bureau", "Bureau"], ["/lundi", "Lundi"]];
export function Nav() {
  const path = usePathname();
  return <header className="top"><div className="top-in"><Link className="brand" href="/">Premier Passage</Link>
    <nav aria-label="Écrans">{LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>)}</nav></div></header>;
}
