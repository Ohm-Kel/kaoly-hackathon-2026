import seed from "./seed/visits.json";
import type { Visit, VisitStatus } from "../types";
import { get, list, put } from "./store";

const VISITS = seed as Visit[];
export const SNAPSHOT_DATE = "2026-12-01"; // day the company data was exported

export async function getVisits(): Promise<Visit[]> {
  const states = new Map((await list("visit_states")).map((s) => [s.id, s.status]));
  return VISITS.map((v) => ({ ...v, status: states.get(v.id) ?? v.status }));
}
export async function getVisit(id: string): Promise<Visit | null> {
  const v = VISITS.find((x) => x.id === id);
  return v ? { ...v, status: (await get("visit_states", id))?.status ?? v.status } : null;
}
export const setStatus = (id: string, status: VisitStatus) => put("visit_states", { id, visitId: id, status });
/** The status written in the company planning, before anyone decided anything here. */
export const plannedStatus = (id: string) => VISITS.find((v) => v.id === id)?.status ?? null;
