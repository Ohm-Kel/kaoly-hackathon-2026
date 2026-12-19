/**
 * Checks the TypeScript intelligence layer against the Python build.
 * Run from /web: npx tsx ../scripts/data/check_intelligence.ts
 */
import { readFileSync } from "node:fs";
import { getInterventions } from "../../web/lib/intelligence/interventions";
import { knownMachine, rankParts, stockFor, suggestParts } from "../../web/lib/intelligence/parts";
import { getLundi } from "../../web/lib/intelligence/lundi";

async function main() {
  const cases = JSON.parse(readFileSync(new URL("./fixtures/parts_parity.json", import.meta.url), "utf8")) as { symptom: string; type: string; brand: string; top3: string[] }[];
  const bad = cases.filter((c) => rankParts(c.symptom, c.type, c.brand).join() !== c.top3.join());
  console.log(`parts ranking: ${cases.length - bad.length}/${cases.length} identical to Python`, bad.slice(0, 2));
  const packets = await getInterventions();
  let parts = 0, differ = 0;
  for (const v of packets) for (const p of v.preflight.parts) {
    parts++;
    const key = (s: { place: string; qty: number }[]) => s.map((x) => `${x.place}=${x.qty}`).sort().join();
    if (key(stockFor(p.ref, v.branch, v.technician.id)) !== key(p.stock)) differ++;
  }
  console.log(`stock: ${parts - differ}/${parts} identical to the export`);
  const unknown = packets.filter((v) => v.equipment && !knownMachine(v.equipment.type, v.equipment.brand));
  const empty = packets.filter((v) => v.equipment && suggestParts({ symptom: "en panne", ...v.equipment, branch: v.branch }).length !== 3);
  console.log(`machines: ${packets.length - unknown.length}/${packets.length} known`, [...new Set(unknown.map((v) => `${v.equipment!.type} ${v.equipment!.brand}`))]);
  const { recommendations } = await getLundi();
  console.log(`lundi: ${recommendations.length} actions`, recommendations.map((r) => `${r.count} | ${r.title} | ${r.amount?.value ?? "-"}`));
  if (bad.length || differ || unknown.length || empty.length || recommendations.length < 3 || recommendations.length > 5) process.exit(1);
}
main();
