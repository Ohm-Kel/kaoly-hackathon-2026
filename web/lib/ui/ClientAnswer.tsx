"use client";
import { Check } from "lucide-react";
import { useState } from "react";
import { call } from "./api";
import { Button, Failure, Notice } from "./kit";
type Answer = "accepted" | "declined";
export function ClientAnswer({ token, company, answer }: { token: string; company: string; answer: Answer | null }) {
  const [given, setGiven] = useState(answer);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function reply(next: Answer) {
    setBusy(true); setProblem(null);
    try { await call(`/api/client/${token}`, { answer: next }); setGiven(next); } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
  }
  if (given) return <Notice role="status" tone={given === "accepted" ? "good" : "neutral"} title={given === "accepted" ? "Devis accepté, merci" : "Devis refusé"}>{given === "accepted" ? `${company} vous contacte pour fixer la date.` : `${company} a reçu votre réponse.`}</Notice>;
  return <div className="grid gap-3">{problem && <Failure message={problem} />}<div className="flex flex-wrap gap-3"><Button variant="go" size="touch" busy={busy} onClick={() => reply("accepted")}><Check className="size-5" aria-hidden />J'accepte ce devis</Button><Button size="touch" disabled={busy} onClick={() => reply("declined")}>Je refuse</Button></div></div>;
}
