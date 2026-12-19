"use client";
/** French speech in and out with what the browser provides. Every caller must also work without it. */
interface Recognition {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; onstart: (() => void) | null;
  start(): void; abort(): void; stop(): void;
}
type Ctor = new () => Recognition;
const ctor = (): Ctor | undefined => {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
export const canListen = () => typeof window !== "undefined" && !!ctor();

/** Phones only allow speech that starts from a tap: call this inside the click handler. */
export function unlockVoice() {
  if ("speechSynthesis" in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(" ")); }
}

/** Reads a text aloud, then calls `then` once. Returns a function that stops it. */
export function speak(text: string, then: () => void): () => void {
  let over = false;
  const end = () => { if (!over) { over = true; clearTimeout(timer); then(); } };
  if (!("speechSynthesis" in window)) { const t = setTimeout(then, 0); return () => clearTimeout(t); }
  const said = new SpeechSynthesisUtterance(text.replace(/\s*—\s*/g, " : ").replace(/ × /g, ", quantité ").replace(/[«»]/g, ""));
  said.lang = "fr-FR";
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").startsWith("fr"));
  if (voice) said.voice = voice;
  said.onend = end; said.onerror = end;
  // Some browsers never report the end of a sentence: do not leave the call stuck.
  const timer = setTimeout(end, 3000 + text.length * 95);
  speechSynthesis.cancel(); speechSynthesis.speak(said);
  return () => { over = true; clearTimeout(timer); speechSynthesis.cancel(); };
}

/** Listens to one answer. `done` gets the text ("" if nothing was heard) or an error code. `started` runs once the microphone is really on. */
export function listen(partial: (text: string) => void, done: (text: string, error: string | null) => void, started?: () => void): { stop(): void; cancel(): void } {
  const C = ctor()!, r = new C();
  let text = "", error: string | null = null, live = true;
  r.lang = "fr-FR"; r.interimResults = true; r.continuous = false;
  r.onresult = (e) => { text = Array.from(e.results, (x) => x[0].transcript).join(" ").trim(); if (live) partial(text); };
  r.onstart = () => { if (live) started?.(); };
  r.onerror = (e) => { error = e.error; };
  r.onend = () => { if (live) { live = false; done(text, error); } };
  try { r.start(); } catch { live = false; setTimeout(() => done("", "start"), 0); }
  return { stop: () => r.stop(), cancel: () => { live = false; r.abort(); } };
}

/** Ringtone and vibration until the returned function is called. */
export function ring(): () => void {
  const A = window.AudioContext, ctx = A ? new A() : null;
  const once = () => {
    navigator.vibrate?.([400, 200, 400]);
    if (!ctx || ctx.state !== "running") return;
    for (const at of [0, 0.5]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.frequency.value = at ? 660 : 880; g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.45);
    }
  };
  once();
  ctx?.resume().then(once, () => {});
  const timer = setInterval(once, 2400);
  return () => { clearInterval(timer); navigator.vibrate?.(0); ctx?.close().catch(() => {}); };
}
