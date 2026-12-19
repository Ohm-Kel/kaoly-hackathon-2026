/** Giving a planned visit to another technician. Server-side only. */
import data from "../../data/performance.json";
import type { Visit, VisitStatus } from "../types";
import { ReportError } from "./reports";
import { get, list, put } from "./store";
import { getVisits, TECHNICIANS } from "./visits";
const WORKING = data.working as Record<string, string[]>;
const OPEN: VisitStatus[] = ["scheduled", "needs_review", "ready", "awaiting_part"];
export interface Candidate { id: string; name: string; visits: number }

/** Same branch, at work that day, and nothing else in that slot. The least busy first. */
export function freeFor(visit: Visit, all: Visit[]): Candidate[] {
  const day = all.filter((v) => v.date === visit.date && v.status !== "cancelled" && v.id !== visit.id);
  return TECHNICIANS.filter((t) => t.branch === visit.branch && t.id !== visit.technician.id && WORKING[visit.date]?.includes(t.id) && !day.some((v) => v.technician.id === t.id && v.slot === visit.slot))
    .map((t) => ({ id: t.id, name: t.name, visits: day.filter((v) => v.technician.id === t.id).length })).sort((a, b) => a.visits - b.visits || a.name.localeCompare(b.name));
}
async function load(id: string) {
  const all = await getVisits(), visit = all.find((v) => v.id === id);
  if (!visit) throw new ReportError(404, "Intervention introuvable");
  return { all, visit };
}
export async function candidates(id: string) { const { all, visit } = await load(id); return OPEN.includes(visit.status) ? freeFor(visit, all) : []; }
export async function assign(id: string, technicianId: string): Promise<Visit> {
  const { all, visit } = await load(id);
  if (!OPEN.includes(visit.status)) throw new ReportError(409, "Cette visite a déjà commencé, est terminée ou annulée : le technicien ne change plus");
  const [here, report, rows] = await Promise.all([get("follow_ups", `ARRIVEE-${id}`), get("reports", `CR-${id}`), list("follow_ups")]);
  if (here || report) throw new ReportError(409, "Le technicien est déjà sur place ou a déjà fait son compte rendu");
  if (rows.some((r) => "kind" in r && r.kind === "call" && r.visitId === id && (r.state === "calling" || r.state === "talking") && Date.now() - Date.parse(r.startedAt) < 15 * 60_000)) throw new ReportError(409, "Un appel est en cours pour cette visite");
  const next = freeFor(visit, all).find((t) => t.id === technicianId);
  if (!next) throw new ReportError(409, "Ce technicien n'est pas disponible sur ce créneau. Rechargez la liste");
  await put("follow_ups", { id: `AFFECT-${id}`, visitId: id, kind: "assign", technician: { id: next.id, name: next.name } });
  return { ...visit, technician: { id: next.id, name: next.name } };
}
