"use client";
import { Check, CircleAlert, MessageCircle, Mic, MicOff, type LucideIcon } from "lucide-react";
import { cn } from "./kit";

export type OrbState = "connecting" | "processing" | "speaking" | "opening" | "listening" | "waiting" | "confirm" | "sending" | "error";
const LABEL: Record<OrbState, string> = {
  connecting: "Connexion", processing: "L'assistant réfléchit", speaking: "L'assistant parle", opening: "Ouverture du micro", listening: "Je t'écoute",
  waiting: "À toi de répondre", confirm: "En attente de ta confirmation", sending: "Envoi au bureau", error: "La réponse n'est pas passée",
};
const ICON: Partial<Record<OrbState, LucideIcon>> = { opening: MicOff, listening: Mic, waiting: MessageCircle, confirm: Check, error: CircleAlert };

/** Shows what the call is really doing. The listening waves appear only while the browser reports an open microphone. */
export function VoiceOrb({ state }: { state: OrbState }) {
  const Icon = ICON[state], busy = state === "connecting" || state === "processing" || state === "sending" || state === "opening";
  return <div className="grid justify-items-center gap-4">
    <div className="relative grid size-24 place-items-center" data-state={state} aria-hidden>
      {state === "listening" && <><span className="absolute inset-0 animate-wave rounded-full bg-teal" /><span className="absolute inset-0 animate-wave rounded-full bg-teal [animation-delay:0.9s]" /></>}
      {busy && <span className="absolute -inset-1.5 animate-turn rounded-full border-2 border-navy-2 border-t-[#5eead4]" />}
      <span className={cn("relative grid size-24 place-items-center rounded-full transition-colors", state === "listening" || state === "speaking" || state === "confirm" ? "bg-teal-strong" : state === "error" ? "bg-bad-ink" : "bg-navy-2")}>
        {state === "speaking" ? <span className="flex h-9 items-center gap-1">{[0, 0.15, 0.3, 0.15, 0].map((d, i) => <span key={i} className="h-full w-1 animate-talk rounded-full bg-white" style={{ animationDelay: `${d}s` }} />)}</span>
          : Icon ? <Icon className="size-9" /> : <span className="size-3 rounded-full bg-[#5eead4]" />}</span></div>
    <p role="status" className="text-sm font-medium text-navy-mute">{LABEL[state]}</p></div>;
}
