"use client";
import { RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { Button, Notice } from "@/lib/ui/kit";
/** Instead of the browser's blank page. What was sent before is already saved. */
export default function Stopped({ error }: { error: Error }) {
  useEffect(() => { console.error("Page stopped:", error.message); }, [error]);
  return <main id="contenu" className="mx-auto grid max-w-lg gap-4 px-4 pt-16"><Notice tone="warn" role="alert" title="La page s'est interrompue">Ce qui a déjà été envoyé est enregistré. Rechargez pour continuer.</Notice><div><Button variant="primary" size="touch" onClick={() => location.reload()}><RotateCcw className="size-5" aria-hidden />Recharger</Button></div></main>;
}
