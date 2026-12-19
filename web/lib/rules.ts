/** The company's own rules for calls and reminders, and the daily round. Server-side only. */
import { documents } from "./db/documents";
import { get } from "./db/store";
import { mailReady, remindPeople } from "./mail";
import type { Draft, Rules } from "./types";
export const RULES_ID = "REGLES";
export const DEFAULTS: Rules = { callDelay: 0, attempts: 3, gap: 30, remindAfter: 24, escalateAfter: 48 };
export async function getRules(): Promise<Rules> {
  const row = await get("follow_ups", RULES_ID);
  if (!row || !("kind" in row) || row.kind !== "rules") return DEFAULTS;
  const { callDelay, attempts, gap, remindAfter, escalateAfter } = row;
  return { callDelay, attempts, gap, remindAfter, escalateAfter };
}
/** Adds minutes to "2026-12-01T15:30", without leaving the day: nobody is called after it. */
export function plusMinutes(at: string, minutes: number) {
  const [d, t] = at.split("T"), [h, m] = t.split(":").map(Number), total = Math.min(h * 60 + m + minutes, 1439);
  return `${d}T${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
export const toSign = (d: Draft) => d.checks.some((c) => c.text.startsWith("À signer par la présidente"));
/** Who must be reminded of what. The office after `remindAfter` hours; the president for her signatures, and for what has waited `escalateAfter` hours. */
export function dueReminders<T extends { draft: Draft }>(docs: T[], rules: Rules, now: number, ageMatters = true) {
  const waiting = docs.filter((d) => d.draft.status === "pending");
  const old = (d: T, hours: number) => now - Date.parse(d.draft.createdAt) >= hours * 3_600_000;
  return {
    bureau: waiting.filter((d) => !toSign(d.draft) && (!ageMatters || old(d, rules.remindAfter))),
    direction: waiting.filter((d) => (toSign(d.draft) && (!ageMatters || old(d, rules.remindAfter))) || old(d, rules.escalateAfter)),
  };
}
/** Every morning on its own, or now when someone asks. Repeats each day until a person decides. */
export async function remind(now: boolean) {
  const due = dueReminders(await documents(), await getRules(), Date.now(), !now), quiet = now ? 60_000 : 12 * 3_600_000;
  const sent = { bureau: 0, direction: 0 };
  for (const who of ["bureau", "direction"] as const) if (due[who].length && (await remindPeople(who, due[who], quiet))) sent[who] = due[who].length;
  return { sent, waiting: due.bureau.length + due.direction.length, mail: mailReady() };
}
