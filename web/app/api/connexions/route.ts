import sources from "@/data/sources.json";
import { handle } from "@/lib/api";
import { keys } from "@/lib/connect";
import { SNAPSHOT_DATE } from "@/lib/db/visits";
import { phoneConfig } from "@/lib/phone";
import { getRules } from "@/lib/rules";
export const dynamic = "force-dynamic";
const set = (...names: string[]) => names.every((n) => process.env[n]?.trim());
export const GET = () => handle(async () => Response.json({
  snapshotDate: SNAPSHOT_DATE, sources, keys: await keys(), rules: await getRules(),
  services: { voice: set("OPENAI_API_KEY"), phone: phoneConfig() !== null, mail: set("BREVO_API_KEY", "MAIL_FROM", "DEMO_EMAIL") },
}));
