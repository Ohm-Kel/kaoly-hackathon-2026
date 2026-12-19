import seed from "./seed/visits.json";
import type { Visit, VisitStatus } from "../types";
import { get, list, put } from "./store";

const VISITS = seed as Visit[];
export const SNAPSHOT_DATE = "2026-12-01"; // day the company data was exported

/** The technicians of the company planning, with their branch. */
export const TECHNICIANS = [...new Map(VISITS.map((v) => [v.technician.id, { ...v.technician, branch: v.branch }])).values()].sort((a, b) => a.name.localeCompare(b.name));
export const MACHINES = [...new Set(VISITS.flatMap((v) => v.equipment ? [v.equipment.type] : []))].sort((a, b) => a.localeCompare(b));
/** The company planning, then the visits added here for new customers. */
export async function getVisits(): Promise<Visit[]> {
  const [rows, extra] = await Promise.all([list("visit_states"), list("follow_ups")]);
  const states = new Map(rows.map((s) => [s.id, s.status]));
  const added = extra.flatMap((r) => "kind" in r && r.kind === "visit" ? [r.visit] : []);
  const given = new Map(extra.flatMap((r) => "kind" in r && r.kind === "assign" ? [[r.visitId, r.technician] as const] : []));
  return [...VISITS, ...added].map((v) => ({ ...v, status: states.get(v.id) ?? v.status, technician: given.get(v.id) ?? v.technician }));
}
export async function getVisit(id: string): Promise<Visit | null> {
  const row = VISITS.some((x) => x.id === id) ? null : await get("follow_ups", `AJOUT-${id}`);
  const v = VISITS.find((x) => x.id === id) ?? (row && "kind" in row && row.kind === "visit" ? row.visit : null);
  if (!v) return null;
  const [state, given] = await Promise.all([get("visit_states", id), get("follow_ups", `AFFECT-${id}`)]);
  return { ...v, status: state?.status ?? v.status, technician: given && "kind" in given && given.kind === "assign" ? given.technician : v.technician };
}
export const setStatus = (id: string, status: VisitStatus) => put("visit_states", { id, visitId: id, status });
/** The status written in the company planning, before anyone decided anything here. */
export const plannedStatus = (id: string) => VISITS.find((v) => v.id === id)?.status ?? "scheduled";
