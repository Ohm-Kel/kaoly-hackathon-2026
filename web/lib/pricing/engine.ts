/**
 * Deterministic pricing: no AI here.
 * Sources: data/documents/grille_tarifaire_2026.md and conditions_contrats_2026.md.
 * Checked against real invoices by `npm run verify`.
 */
import catalogue from "./data/parts.json";
import type { Branch, DraftLine, Plan, VisitType } from "../types";

export const RATES: Record<Branch, { travel: number; hour: number; leakCheck: number }> = {
  Paris: { travel: 79, hour: 92, leakCheck: 145 },
  Lyon: { travel: 69, hour: 86, leakCheck: 135 },
};
export const PARTS = catalogue as unknown as Record<string, [label: string, price: number]>;

export interface PricingInput {
  branch: Branch; plan: Plan | null; type: VisitType; clientAbsent: boolean;
  minutes: number | null; parts: { ref: string; qty: number }[];
}
/** Refrigerant is sold by the kilo; everything else by the piece. */
export const isByWeight = (ref: string) => ref.startsWith("FLUID-");
const round = (n: number) => Math.round(n * 100) / 100;

/** One-hour minimum, then every half-hour started. */
export const billedHours = (minutes: number) => Math.max(2, Math.ceil(minutes / 30)) / 2;

export function duration(minutes: number) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return h ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`;
}

export function priceVisit(v: PricingInput): { lines: DraftLine[]; totalHT: number } {
  const rate = RATES[v.branch];
  const lines: DraftLine[] = [];
  const add = (label: string, detail: string, amount: number) => lines.push({ label, detail, amount: round(amount) });
  const included = `Inclus dans le contrat ${v.plan}`;
  const repair = v.type === "depannage" || v.type === "revisite";

  if (v.clientAbsent) {
    if (repair || v.type === "controle_etancheite")
      v.plan ? add("Déplacement, client absent", "Client sous contrat : rien à payer", 0)
             : add("Déplacement, client absent", `Forfait ${v.branch}`, rate.travel);
  } else if (v.type === "controle_etancheite") {
    v.plan ? add("Contrôle d'étanchéité", included, 0) : add("Contrôle d'étanchéité", `Forfait ${v.branch}`, rate.leakCheck);
  } else if (repair) {
    if (v.type === "revisite") add("Déplacement", "Retour : jamais facturé une deuxième fois", 0);
    else v.plan ? add("Déplacement", included, 0) : add("Déplacement", `Forfait ${v.branch}`, rate.travel);

    const hours = billedHours(v.minutes ?? 0);
    const worked = `${duration(v.minutes ?? 0)} sur place, ${duration(hours * 60)} à ${rate.hour} €/h`;
    const labourBilled = v.type === "revisite" ? !v.plan : !v.plan || v.plan === "Essentiel";
    labourBilled ? add("Main-d'œuvre", worked, hours * rate.hour)
      : add("Main-d'œuvre", v.type === "revisite" ? "Retour sous contrat : non facturé" : included, 0);

    for (const p of v.parts) {
      const part = PARTS[p.ref];
      if (!part) throw new Error(`Pièce inconnue au catalogue : ${p.ref}`);
      const label = isByWeight(p.ref) ? `${part[0].replace(/ \(kg\)$/, "")}, ${p.qty.toLocaleString("fr-FR")} kg`
        : p.qty > 1 ? `${part[0]} × ${p.qty}` : part[0];
      v.plan === "Premium" ? add(label, included, 0) : add(label, `${p.ref}, prix catalogue`, part[1] * p.qty);
    }
  } else add("Visite", "Non facturée à la visite", 0);

  return { lines, totalHT: round(lines.reduce((s, l) => s + l.amount, 0)) };
}
