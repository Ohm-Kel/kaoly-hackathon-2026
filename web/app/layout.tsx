import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import { Shell } from "@/lib/ui/Nav";
import "./globals.css";
export const metadata: Metadata = { title: "Premier Passage", description: "Avant la visite, un trajet utile. Après la visite, un travail payé." };
export const viewport: Viewport = { themeColor: "#f4f3ef" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><body><Shell>{children}</Shell></body></html>;
}
