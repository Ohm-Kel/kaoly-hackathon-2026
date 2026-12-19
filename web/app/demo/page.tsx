import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Page } from "@/lib/ui/kit";
export const metadata: Metadata = { title: "Premier Passage: the demo in under two minutes" };
const STEPS = ["Is the trip still needed? The records answer before the technician leaves.", "No report after the visit: the AI calls the technician, in French.", "Fixed rules price the work, a person approves, the customer gets a private page.",
  "The CEO's Monday: forgotten repairs and late payments, ready to send.", "Any other field-service company opens its own account."];
/** For the judges, so in English. The recording shows this live app. */
export default function Demo() {
  return <div lang="en"><Page stacked title="Demo" lead="Premier Passage in under two minutes" intro="Recorded on this live app, with loading time cut. The technician's answers are typed here; in the app you can speak." width="max-w-[72rem]">
    <video className="aspect-video w-full rounded-3xl border border-line bg-ink" controls playsInline preload="metadata" poster="/demo.jpg" src="/demo.mp4" aria-label="Premier Passage demo video, English voice and captions" />
    <ol className="grid list-decimal gap-2 pl-5">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
    <div className="flex flex-wrap gap-3"><Link className={buttonClass("primary")} href="/">Try the live app</Link><a className={buttonClass()} href="https://github.com/Ohm-Kel/kaoly-hackathon-2026">Read the code</a></div></Page></div>;
}
