import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource-variable/geist";
import { COOKIE, unseal } from "@/lib/session";
import { Shell } from "@/lib/ui/Nav";
import { STURDY } from "@/lib/ui/sturdy";
import "./globals.css";
export const metadata: Metadata = { title: "Premier Passage", description: "Avant la visite, un trajet utile. Après la visite, un travail payé.", other: { google: "notranslate" } };
export const viewport: Viewport = { themeColor: "#f4f3ef" };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = unseal((await cookies()).get(COOKIE)?.value);
  return <html lang="fr" translate="no" className="notranslate"><head><script dangerouslySetInnerHTML={{ __html: STURDY }} /></head><body><Shell session={session}>{children}</Shell></body></html>;
}
