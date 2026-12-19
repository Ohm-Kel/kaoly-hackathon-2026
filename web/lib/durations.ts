/** How long a visit usually takes: 75% of Brévane's past visits of this type were finished by then. See scripts/data/build_durations.py. */
import data from "../data/durations.json";
import { plusMinutes } from "./rules";
import type { Visit } from "./types";
const USUAL = data.usual as Record<string, Record<string, number>>;
export const usualMinutes = (v: Pick<Visit, "branch" | "type">): number | null => USUAL[v.branch]?.[v.type] ?? null;
/** When the work should be over: from the arrival if the technician gave it, otherwise the end of the planned slot. */
export function expectedEnd(v: Pick<Visit, "branch" | "type" | "date" | "slot">, arrivedAt?: string): string {
  const usual = usualMinutes(v);
  return arrivedAt && usual ? plusMinutes(arrivedAt, usual) : `${v.date}T${v.slot.split("-")[1]}`;
}
