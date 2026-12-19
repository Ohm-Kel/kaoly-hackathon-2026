import type { Metadata } from "next";
import "@fontsource-variable/source-sans-3";
import { Nav } from "@/lib/ui/Nav";
import "./globals.css";
export const metadata: Metadata = { title: "Premier Passage", description: "Avant la visite, un trajet utile. Après la visite, un travail payé." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><body><Nav />{children}</body></html>;
}
