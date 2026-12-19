import sources from "@/data/sources.json";
import { handle } from "@/lib/api";
import { keys } from "@/lib/connect";
import { strictCodes, technicianCode } from "@/lib/session";
import { getVisits, SNAPSHOT_DATE } from "@/lib/db/visits";
import { phoneConfig } from "@/lib/phone";
import { getRules } from "@/lib/rules";
export const dynamic = "force-dynamic";
const set = (...names: string[]) => names.every((n) => process.env[n]?.trim());
/** For the office, which gives each technician their own. */
const codes = async () => [...new Map((await getVisits()).filter((v) => v.date === SNAPSHOT_DATE).map((v) => [v.technician.id, { name: v.technician.name, branch: v.branch, code: technicianCode(v.technician.id) }])).values()].sort((a, b) => a.name.localeCompare(b.name));
export const GET = () => handle(async () => Response.json({
  snapshotDate: SNAPSHOT_DATE, codes: await codes(), strictCodes: strictCodes(), sources, keys: await keys(), rules: await getRules(),
  services: { voice: set("OPENAI_API_KEY"), phone: phoneConfig() !== null, mail: set("BREVO_API_KEY", "MAIL_FROM", "DEMO_EMAIL") },
}));
