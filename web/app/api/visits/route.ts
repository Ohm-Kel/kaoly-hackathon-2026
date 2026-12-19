import { handle } from "@/lib/api";
import { getVisits, SNAPSHOT_DATE } from "@/lib/db/visits";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => Response.json({ snapshotDate: SNAPSHOT_DATE, visits: await getVisits() }));
