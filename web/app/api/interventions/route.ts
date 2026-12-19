import { handle } from "@/lib/api";
import { getInterventions, SNAPSHOT_DATE } from "@/lib/intelligence/interventions";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => Response.json({ snapshotDate: SNAPSHOT_DATE, interventions: await getInterventions() }));
