"use client";
import { useState } from "react";
import { call } from "./api";
export function ResetDemo() {
  const [step, setStep] = useState<"idle" | "ask" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  async function reset() {
    setStep("busy"); setError(null);
    try { await call("/api/demo/reset", { confirm: true }); setStep("done"); } catch (e) { setError((e as Error).message); setStep("ask"); }
  }
  return <div className="stack" style={{ marginTop: "2rem", justifyItems: "start" }}>
    {step === "idle" && <button className="btn" onClick={() => setStep("ask")}>Recommencer la démonstration</button>}
    {(step === "ask" || step === "busy") && <div className="card stack" role="group" aria-label="Recommencer la démonstration">
      <p style={{ margin: 0 }}>Les comptes rendus, documents et décisions saisis ici seront effacés pour tout le monde. Les données de Brévane ne changent pas.</p>
      <div className="row"><button className="btn main" disabled={step === "busy"} onClick={reset}>Tout effacer et recommencer</button><button className="btn" disabled={step === "busy"} onClick={() => setStep("idle")}>Annuler</button></div></div>}
    {step === "done" && <div className="card teal" role="status">C'est fait. La démonstration repart de zéro.</div>}
    {error && <div className="err" role="alert">{error}</div>}
  </div>;
}
