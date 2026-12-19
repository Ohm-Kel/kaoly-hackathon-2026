"use client";
import { CircleAlert, FileCheck2, LoaderCircle, MessageCircle, Mic, MicOff, type LucideIcon } from "lucide-react";
import { cn } from "./kit";
import { Sphere } from "./Sphere";

export type OrbState = "connecting" | "processing" | "speaking" | "opening" | "listening" | "waiting" | "confirm" | "sending" | "error";
const LABEL: Record<OrbState, string> = {
  connecting: "Connexion", processing: "L'assistant réfléchit", speaking: "L'assistant parle", opening: "Ouverture du micro", listening: "Je t'écoute",
  waiting: "À toi de répondre", confirm: "En attente de ta confirmation", sending: "Envoi au bureau", error: "La réponse n'est pas passée",
};
const ICON: Partial<Record<OrbState, LucideIcon>> = { opening: MicOff, listening: Mic, waiting: MessageCircle, confirm: FileCheck2, error: CircleAlert };
/** Waves spreading from the sphere: used only for a microphone that is really on, or a phone that is really ringing. */
export const Waves = () => <><span className="absolute inset-0 animate-wave rounded-full bg-accent/40" /><span className="absolute inset-0 animate-wave rounded-full bg-mint/50 [animation-delay:0.9s]" /></>;

/** Shows what the call is really doing: an icon and words say it, the glass only follows. It moves when the assistant or the technician has the floor. */
export function VoiceOrb({ state, small }: { state: OrbState; small?: boolean }) {
  const Icon = ICON[state], busy = state === "connecting" || state === "processing" || state === "sending" || state === "opening";
  return <div className="grid justify-items-center" data-state={state}>
    <span className={cn("grid size-13 place-items-center rounded-2xl", state === "error" ? "bg-bad-soft text-bad-ink" : "bg-accent-soft text-accent-ink")} aria-hidden>
      {state === "speaking" ? <span className="flex h-6 items-center gap-1">{[0, 0.15, 0.3, 0.15, 0].map((d, i) => <span key={i} className="h-full w-1 animate-talk rounded-full bg-current" style={{ animationDelay: `${d}s` }} />)}</span>
        : busy ? <LoaderCircle className="size-6 animate-turn" /> : Icon && <Icon className="size-6" strokeWidth={1.75} />}</span>
    <p role="status" className={cn("mt-2.5 font-medium", state === "error" ? "text-bad-ink" : "text-accent-ink")}>{LABEL[state]}</p>
    {!small && <div className={cn("relative mt-5 size-40 transition duration-500 sm:size-48", busy && "opacity-70 saturate-50", state === "error" && "opacity-50 grayscale")} aria-hidden>
      {state === "listening" && <Waves />}
      <Sphere name="voix" eager className={cn("size-full", state === "speaking" && "animate-breathe")} /></div>}</div>;
}
