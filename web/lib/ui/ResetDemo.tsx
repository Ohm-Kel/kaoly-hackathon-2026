"use client";
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { call } from "./api";
import { Button, cardClass, cn, Failure, Notice } from "./kit";
export function ResetDemo() {
  const [step, setStep] = useState<"idle" | "ask" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  async function reset() {
    setStep("busy"); setError(null);
    try { await call("/api/demo/reset", { confirm: true }); setStep("done"); } catch (e) { setError((e as Error).message); setStep("ask"); }
  }
  return <div className="grid max-w-xl justify-items-start gap-3">
    {step === "idle" && <Button variant="ghost" onClick={() => setStep("ask")}><RotateCcw className="size-4" aria-hidden />Recommencer la démonstration</Button>}
    {(step === "ask" || step === "busy") && <div className={cn(cardClass, "grid animate-enter gap-4 p-4")} role="group" aria-label="Recommencer la démonstration">
      <p className="text-sm">Les comptes rendus, documents, décisions, nouveaux clients et clés API de Brévane créés ici seront effacés pour tout le monde. Ses fichiers et les comptes des autres entreprises ne changent pas.</p>
      <div className="flex flex-wrap gap-2"><Button variant="danger" busy={step === "busy"} onClick={reset}>Tout effacer et recommencer</Button><Button disabled={step === "busy"} onClick={() => setStep("idle")}>Annuler</Button></div></div>}
    {step === "done" && <Notice tone="good" role="status">C'est fait. La démonstration repart de zéro.</Notice>}
    {error && <Failure message={error} />}
  </div>;
}
