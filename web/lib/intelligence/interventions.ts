/**
 * Shared, read-only access to intervention packets (facts + history + preflight).
 * Server-side only: never import this file from a "use client" component.
 *
 *   const packet = await getIntervention("PLAN-2026-0008"); // null if unknown
 *
 * Facts and live status come from the app's store. History and preflight come from
 * web/data/visits.json, built from the company files by scripts/data/build_visits.py.
 */
import data from "@/data/visits.json";
import { getVisit, getVisits, SNAPSHOT_DATE } from "@/lib/db/visits";
import type { InterventionPacket, Visit } from "@/lib/types";

export { SNAPSHOT_DATE };

type Intelligence = Pick<InterventionPacket, "history" | "preflight">;
const INTELLIGENCE = new Map<string, Intelligence>(
  (data as unknown as InterventionPacket[]).map(({ id, history, preflight }) => [id, { history, preflight }]),
);

function packet(visit: Visit): InterventionPacket {
  const found = INTELLIGENCE.get(visit.id);
  // A visit added here is for a new customer: there is no past to compare with, and we say so.
  if (!found && visit.id.startsWith("NOUV-")) return { ...visit, history: [], preflight: { necessity: { status: "needed", reason: "Nouveau client : aucun passage dans l'historique.", evidence: [] }, parts: [], concerns: [] } };
  if (!found) throw new Error(`No preflight data for ${visit.id}: run scripts/data/build_visits.py`);
  // A copy, so that callers cannot alter the shared data.
  return { ...visit, ...structuredClone(found) };
}

/** One intervention, or null when the ID does not exist. Throws StoreError if the database is down. */
export async function getIntervention(id: string): Promise<InterventionPacket | null> {
  const visit = await getVisit(id);
  return visit && packet(visit);
}

/** The 190 planned interventions of 1 to 5 December 2026. */
export async function getInterventions(): Promise<InterventionPacket[]> {
  return (await getVisits()).map(packet);
}
