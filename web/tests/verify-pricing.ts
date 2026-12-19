/** Re-prices every past visit linked to a real invoice and compares to the cent. Run `npm run data` first. */
import { readFileSync } from "node:fs";
import { priceVisit } from "../lib/pricing/engine";
import type { Branch, Plan, VisitType } from "../lib/types";

type Row = [string, Branch, Plan | null, VisitType, boolean, number | null, [string, number][], number, boolean];
const rows: Row[] = JSON.parse(readFileSync(new URL("./fixtures/invoices.json", import.meta.url), "utf8"));
const tally: Record<string, [ok: number, all: number]> = {};
const count = (k: string, ok: boolean) => { const t = (tally[k] ??= [0, 0]); t[0] += +ok; t[1]++; };
for (const [, branch, plan, type, clientAbsent, minutes, parts, invoiced, unclear] of rows) {
  const { totalHT } = priceVisit({ branch, plan, type, clientAbsent, minutes, parts: parts.map(([ref, qty]) => ({ ref, qty })) });
  const ok = Math.abs(totalHT - invoiced) < 0.02;
  count("All linked invoices", ok); count(`  ${branch}`, ok);
  if (!unclear) count("Contract known", ok);
}
for (const [k, [ok, all]] of Object.entries(tally)) console.log(`${k.padEnd(22)} ${ok}/${all}  ${((100 * ok) / all).toFixed(1)}%`);
const [ok, all] = tally["All linked invoices"];
if (ok / all < 0.95) { console.error("Pricing accuracy dropped below 95%"); process.exit(1); }
