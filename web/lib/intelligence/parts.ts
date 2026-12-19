/**
 * Parts suggestions and recorded stock. Server-side only.
 * The model ranks catalogue parts; stock figures are looked up, never predicted.
 * Built and measured by scripts/data/build_parts.py.
 */
import modelData from "@/data/parts-model.json";
import stockData from "@/data/stock.json";
import type { Branch, Preflight } from "@/lib/types";

interface Model {
  trainedOn: number;
  testedFrom: string;
  metrics: Record<Branch, { n: number; top3: number; baseline: number }>;
  classes: string[];
  intercept: number[];
  features: Record<string, [idf: number, classes: number[], weights: number[]]>;
  evidence: Record<string, Record<string, [repairs: number, latest: string[]]>>;
  catalogue: Record<string, [label: string, brand: string | null]>;
}
const MODEL = modelData as unknown as Model;
const STOCK = stockData as unknown as Record<string, [Branch, number, string | null, string | null][]>;

export interface Suggestion {
  ref: string; label: string; reason: string;
  evidence: string[]; // past repairs with this part on the same machine type and brand
  stock: Preflight["parts"][number]["stock"];
}
export const ACCURACY = MODEL.metrics;
export const isCatalogueRef = (ref: string) => Object.hasOwn(MODEL.catalogue, ref);
export const partLabel = (ref: string): string | null => (isCatalogueRef(ref) ? MODEL.catalogue[ref][0] : null);
/** Recorded stock: assigned van, own warehouse, then other places. A snapshot, to be confirmed by a person. */
export function stockFor(ref: string, branch: Branch, technicianId?: string): Suggestion["stock"] {
  const site = { Paris: "Gennevilliers", Lyon: "Vénissieux" };
  const rows = (Object.hasOwn(STOCK, ref) ? STOCK[ref] : []).map(([where, qty, tech, name]) => ({
    qty, van: tech !== null && tech !== technicianId,
    rank: tech !== null && tech === technicianId ? 0 : (where === branch ? 1 : 3) + (tech === null ? 0 : 1),
    place: tech === null ? `Magasin ${site[where]}` : `Véhicule ${tech} ${name} (${site[where]})`,
  })).sort((a, b) => a.rank - b.rank || b.qty - a.qty || a.place.localeCompare(b.place));
  const otherVans = rows.filter((r) => r.van).slice(0, 3);
  return rows.filter((r) => !r.van || otherVans.includes(r)).map(({ place, qty }) => ({ place, qty }));
}

/** Same tokens as the training script: lower case, words of two characters or more, then pairs of words. */
function terms(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) ?? [];
  return [...words, ...words.slice(1).map((w, i) => `${words[i]} ${w}`)];
}

/** True when the history holds repairs with a part for both this machine type and this brand. */
export const knownMachine = (type: string, brand: string) =>
  [`T_${type.replaceAll(" ", "_")}`, `B_${brand}`].every((t) => Object.hasOwn(MODEL.features, terms(t)[0]));

/** False when no word of the symptom is known to the model, so a ranking would not reflect it. */
export const understandsSymptom = (symptom: string) => terms(symptom).some((t) => Object.hasOwn(MODEL.features, t));

export function rankParts(symptom: string, type: string, brand: string, count = 3): string[] {
  const counts = new Map<string, number>();
  for (const t of terms(`${symptom} T_${type.replaceAll(" ", "_")} B_${brand}`))
    if (Object.hasOwn(MODEL.features, t)) counts.set(t, (counts.get(t) ?? 0) + 1);
  const weights = [...counts].map(([t, n]) => [t, n * MODEL.features[t][0]] as const);
  const length = Math.hypot(...weights.map(([, w]) => w)) || 1;
  const scores = [...MODEL.intercept];
  for (const [t, w] of weights) {
    const [, classes, coef] = MODEL.features[t];
    classes.forEach((c, i) => { scores[c] += (w / length) * coef[i]; });
  }
  return MODEL.classes.map((ref, i) => ({ ref, s: scores[i] }))
    .filter(({ ref }) => { const b = MODEL.catalogue[ref][1]; return b === null || b === brand; })
    .sort((a, b) => b.s - a.s).slice(0, count).map(({ ref }) => ref);
}

export function suggestParts(i: { symptom: string; type: string; brand: string; branch: Branch; technicianId?: string }): Suggestion[] {
  return rankParts(i.symptom, i.type, i.brand).map((ref) => {
    const [repairs, evidence] = MODEL.evidence[ref]?.[`${i.type}|${i.brand}`] ?? [0, []];
    return {
      ref, label: MODEL.catalogue[ref][0], evidence, stock: stockFor(ref, i.branch, i.technicianId),
      reason: repairs
        ? `Panne proche de réparations passées. Pièce déjà citée ${repairs} fois sur ce type de machine (${i.type}, ${i.brand}).`
        : `Panne proche de réparations passées sur d'autres machines. Aucun cas retrouvé sur ${i.type}, ${i.brand}.`,
    };
  });
}
