"use client";
import { Check, CircleAlert, MessageCircle, Mic, MicOff, type LucideIcon } from "lucide-react";
import { cn } from "./kit";

export type OrbState = "connecting" | "processing" | "speaking" | "opening" | "listening" | "waiting" | "confirm" | "sending" | "error";
const LABEL: Record<OrbState, string> = {
  connecting: "Connexion", processing: "L'assistant réfléchit", speaking: "L'assistant parle", opening: "Ouverture du micro", listening: "Je t'écoute",
  waiting: "À toi de répondre", confirm: "En attente de ta confirmation", sending: "Envoi au bureau", error: "La réponse n'est pas passée",
};
const ICON: Partial<Record<OrbState, LucideIcon>> = { opening: MicOff, listening: Mic, waiting: MessageCircle, confirm: Check, error: CircleAlert };
/** Waves spreading from the sphere: used only for a microphone that is really on, or a phone that is really ringing. */
export const Waves = () => <><span className="absolute inset-0 animate-wave rounded-full bg-primary/35" /><span className="absolute inset-0 animate-wave rounded-full bg-violet/30 [animation-delay:0.9s]" /></>;

/** Shows what the call is really doing. Bright when the assistant or the technician has the floor, pale while something is loading. */
export function VoiceOrb({ state, small }: { state: OrbState; small?: boolean }) {
  const Icon = ICON[state], busy = state === "connecting" || state === "processing" || state === "sending" || state === "opening";
  return <div className={cn("grid justify-items-center", small ? "gap-2" : "gap-5")}>
    <div className={cn("relative grid place-items-center", small ? "size-14" : "size-32")} data-state={state} aria-hidden>
      {state === "listening" && <Waves />}
      {busy && <span className="absolute -inset-2 animate-turn rounded-full border-[3px] border-primary/10 border-t-primary border-r-violet" />}
      <span className={cn("relative grid size-full place-items-center rounded-full", state === "error" ? "bg-bad-ink text-white" : busy ? "orb-rest text-primary" : "orb text-white", state === "speaking" && "animate-breathe")}>
        {state === "speaking" ? <span className={cn("flex items-center", small ? "h-6 gap-1" : "h-11 gap-1.5")}>{[0, 0.15, 0.3, 0.15, 0].map((d, i) => <span key={i} className={cn("h-full animate-talk rounded-full bg-white", small ? "w-1" : "w-1.5")} style={{ animationDelay: `${d}s` }} />)}</span>
          : Icon ? <Icon className={small ? "size-6" : "size-11"} strokeWidth={1.75} /> : <span className="flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className={cn("rounded-full bg-primary", small ? "size-1.5" : "size-2")} />)}</span>}</span></div>
    <p role="status" className={cn("tint rounded-full px-3 py-1 text-sm font-medium", state === "error" ? "bg-bad-soft text-bad-ink" : "bg-primary-soft text-primary-ink")}>{LABEL[state]}</p></div>;
}
