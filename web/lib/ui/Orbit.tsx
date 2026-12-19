"use client";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ROLES, type Role } from "../roles";
import { Button, cn, Failure } from "./kit";
import { enter } from "./session";
import { Sphere, type SphereName } from "./Sphere";

/** `at` is the resting place on the orbit, clockwise from the right. */
const PLACES: { role: Role; sphere: SphereName; at: string }[] = [
  { role: "direction", sphere: "lundi", at: "137deg" }, { role: "regulation", sphere: "interventions", at: "223deg" },
  { role: "technicien", sphere: "technicien", at: "317deg" }, { role: "bureau", sphere: "documents", at: "43deg" }];
const TURN_SECONDS = 160;

/** The four people of the product, drifting around its name: choosing one signs in. The orbit slows to a stop under a pointer, a finger or keyboard focus. */
export function Orbit({ known, children }: { known: boolean; children: React.ReactNode }) {
  const list = useRef<HTMLUListElement>(null), held = useRef(false), stopped = useRef(false);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState<Role | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  async function go(role: Role) {
    if (role === "technicien" || !known) return location.assign(`/connexion?role=${role}`); // the password once per device, and a technician also says who they are
    setBusy(role); setProblem(null);
    try { await enter(role, ROLES[role].home); } catch (e) { setProblem((e as Error).message); setBusy(null); }
  }
  useEffect(() => {
    const wide = matchMedia("(min-width: 1024px) and (min-height: 640px)"), still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, before = 0, angle = 0, speed = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - before) / 1000, 0.05); before = now;
      speed += ((held.current || stopped.current ? 0 : 360 / TURN_SECONDS) - speed) * Math.min(1, dt * 3);
      if (speed > 0.01) { angle = (angle + speed * dt) % 360; list.current?.style.setProperty("--turn", `${angle.toFixed(3)}deg`); }
      frame = requestAnimationFrame(tick);
    };
    const run = () => { cancelAnimationFrame(frame); before = performance.now(); if (wide.matches && !still.matches) frame = requestAnimationFrame(tick); };
    run(); wide.addEventListener("change", run); still.addEventListener("change", run);
    return () => { cancelAnimationFrame(frame); wide.removeEventListener("change", run); still.removeEventListener("change", run); };
  }, []);
  const hold = (on: boolean) => () => { held.current = on; };
  return <div className="orbit-stage grid gap-10">
    <div className="orbit-title text-center">{children}{problem && <div className="mx-auto mt-4 max-w-sm text-left"><Failure message={problem} /></div>}</div>
    <ul ref={list} className="orbit">{PLACES.map(({ role, sphere, at }, i) => <li key={role} className="orbit-item" style={{ "--at": at } as CSSProperties}>
      <button type="button" disabled={busy !== null} aria-label={`Entrer : ${ROLES[role].label}`} onClick={() => go(role)} className={cn("group block rounded-full focus-visible:outline-offset-8", busy === role && "animate-breathe")} onPointerEnter={hold(true)} onPointerLeave={hold(false)} onFocus={hold(true)} onBlur={hold(false)}>
        <span className="orbit-ball max-lg:animate-float" style={{ animationDelay: `${i * -1.7}s` }}><Sphere name={sphere} eager className="size-full" /></span>
        <span className="orbit-name text-lg font-medium tracking-[-0.01em] underline-offset-8 decoration-accent decoration-2 group-hover:underline xl:text-xl">{ROLES[role].label}</span></button></li>)}</ul>
    <Button variant="ghost" size="icon" className="absolute right-0 -bottom-12 rounded-full! not-lg:hidden motion-reduce:hidden" aria-label={paused ? "Reprendre le mouvement" : "Arrêter le mouvement"} onClick={() => { stopped.current = !paused; setPaused(!paused); }}>
      {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}</Button>
  </div>;
}
