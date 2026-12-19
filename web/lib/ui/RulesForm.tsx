"use client";
import { useState } from "react";
import type { Rules } from "../types";
import { call } from "./api";
import { Button, Failure, Field, inputClass } from "./kit";
const FIELDS: [keyof Rules, string, string][] = [
  ["callDelay", "Premier appel au technicien", "minutes après la fin prévue de la visite"], ["attempts", "Nombre d'appels", "puis un courriel au bureau"], ["gap", "Entre deux appels", "minutes"],
  ["remindAfter", "Rappel au bureau", "heures sans validation, puis chaque matin ouvré"], ["escalateAfter", "Rappel à la présidente", "heures sans validation"]];
export function RulesForm({ rules }: { rules: Rules }) {
  const [typed, setTyped] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, String(rules[k])])) as Record<keyof Rules, string>);
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [problem, setProblem] = useState<string | null>(null);
  async function save() {
    setState("busy"); setProblem(null);
    try { await call("/api/connexions/regles", Object.fromEntries(FIELDS.map(([k]) => [k, Number(typed[k])]))); setState("saved"); } catch (e) { setProblem((e as Error).message); setState("idle"); }
  }
  return <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
    <div className="grid items-start gap-5 sm:grid-cols-2 xl:grid-cols-5">{FIELDS.map(([k, label, hint]) => <Field key={k} label={label} hint={hint}><input className={inputClass} inputMode="numeric" required value={typed[k]} onChange={(e) => { setTyped({ ...typed, [k]: e.target.value.replace(/\D/g, "").slice(0, 3) }); setState("idle"); }} /></Field>)}</div>
    {problem && <Failure message={problem} />}
    <div className="flex flex-wrap items-center gap-3"><Button type="submit" variant="primary" busy={state === "busy"}>Enregistrer les règles</Button>{state === "saved" && <p role="status" className="text-sm text-good-ink">Règles enregistrées.</p>}</div></form>;
}
