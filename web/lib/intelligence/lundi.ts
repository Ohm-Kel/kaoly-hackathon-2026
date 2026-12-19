/**
 * Lundi: three to five decisions for the week, each with its source records. Server-side only.
 * Counts come from rules and amounts from the pricing engine: no language model is involved.
 */
import data from "@/data/lundi.json";
import { list, replaceDraft } from "@/lib/db/store";
import { priceVisit } from "@/lib/pricing/engine";
import type { Branch, Draft, InterventionPacket, Plan, Visit } from "@/lib/types";
import { getInterventions, SNAPSHOT_DATE } from "./interventions";
import { getPerformance } from "./performance";

interface Uninvoiced {
  id: string; date: string; deadline: string; branch: Branch; customerId: string; customer: string;
  plan: Plan | null; minutes: number | null; parts: [ref: string, qty: number][];
}
interface Overdue {
  count: number; totalTTC: number; blank: number;
  top: { customerId: string; customer: string; totalTTC: number; invoices: string[]; count: number; oldestDue: string; lines: [id: string, due: string, ttc: number][] }[];
}
const DATA = data as unknown as { uninvoiced: Uninvoiced[]; overdue: Record<Branch, Overdue> };
const SETTLED = "2026-11-16"; // younger visits may simply be in the normal invoicing queue (Lyon median: 15 days)
const SHOWN = 5;

/** The twenty Paris customers who owe the most on late invoices with no reminder recorded. */
export const lateCustomers = DATA.overdue.Paris.top;

export interface Recommendation {
  id: string;
  title: string;
  why: string;
  action: string;
  owner: string;
  count: number;
  amount: { value: number; label: string } | null;
  evidence: { sourceIds: string[]; text: string }[]; // the first ones; `count` is the full number
  caution: string;
  status: "pending" | "approved" | "rejected";
}

const day = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const isOpen = (v: InterventionPacket) => ["scheduled", "needs_review", "ready", "awaiting_part"].includes(v.status);
const byDate = (a: InterventionPacket, b: InterventionPacket) =>
  a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot) || a.id.localeCompare(b.id);
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Finished repairs with no invoice found, still inside the six-week limit, priced by the engine. */
function toInvoice() {
  return DATA.uninvoiced.filter((v) => v.deadline >= SNAPSHOT_DATE && v.date <= SETTLED)
    .map((v) => ({ ...v, ...priceVisit({ branch: v.branch, plan: v.plan, type: "depannage", clientAbsent: false, minutes: v.minutes, parts: v.parts.map(([ref, qty]) => ({ ref, qty })) }) }))
    .map((v) => ({ ...v, total: v.totalHT })).filter((v) => v.total > 0).sort((a, b) => a.deadline.localeCompare(b.deadline) || b.total - a.total);
}
/** One invoice draft per forgotten repair. A person still checks and approves each one. */
export function forgottenInvoices(createdAt: string): Draft[] {
  return toInvoice().map((v) => ({
    id: `FAC-${v.id}`, visitId: v.id, reportId: "", kind: "invoice", lines: v.lines, totalHT: v.totalHT, level: "orange", status: "pending", decidedBy: null, decidedAt: null, createdAt,
    checks: [{ level: "orange", text: `Aucune facture retrouvée. Vérifiez la garantie et une facture sans numéro de bon, puis facturez avant le ${day(v.deadline)}` },
      { level: "green", text: v.plan ? `Contrat ${v.plan} actif à cette date` : "Aucun contrat actif à cette date" }],
  }));
}
/** The drafts still missing are written. Existing ones are never overwritten. */
export const prepareForgotten = async () => (await Promise.all(forgottenInvoices(new Date().toISOString()).map((d) => replaceDraft(null, d)))).filter(Boolean).length;
/** What accounting can still recover: repairs with no draft yet, the nearest deadline first, and the late payments. */
export async function toRecover() {
  const known = new Set((await list("drafts")).map((d) => d.id)), left = toInvoice().filter((v) => !known.has(`FAC-${v.id}`));
  return { repairs: left.length, totalHT: Math.round(left.reduce((s, v) => s + v.totalHT, 0) * 100) / 100, next: left.slice(0, 4).map((v) => ({ id: v.id, customer: v.customer, branch: v.branch, deadline: v.deadline, totalHT: v.totalHT })),
    late: { count: DATA.overdue.Paris.count, totalTTC: DATA.overdue.Paris.totalTTC } };
}
/** A past repair, in the shape the office screen knows. */
export function pastVisit(id: string): Visit | null {
  const v = DATA.uninvoiced.find((x) => x.id === id);
  return v ? { id, date: v.date, slot: "", branch: v.branch, status: "completed", type: "depannage", priority: "P3", customer: { id: v.customerId, name: v.customer, address: null }, equipment: null,
    technician: { id: "", name: "" }, contract: v.plan ? { id: "", plan: v.plan } : null, problem: null, expectedPart: null, originId: null, dispatchNote: null } : null;
}

export async function getLundi() {
  const [packets, approvals, drafts, performance] = await Promise.all([getInterventions(), list("approvals"), list("drafts"), getPerformance()]);
  const open = packets.filter(isOpen).sort(byDate);
  const out: Omit<Recommendation, "status">[] = [];

  const doubtful = open.filter((v) => v.type === "revisite" && v.preflight.necessity.status === "to_check");
  if (doubtful.length) out.push({
    id: "REC-visites-a-verifier", count: doubtful.length, amount: null, owner: "Régulation",
    title: `${plural(doubtful.length, "retour semble", "retours semblent")} déjà fait${doubtful.length > 1 ? "s" : ""}`,
    why: "L'historique montre la même pièce déjà posée chez le même client, après la demande.",
    action: "Faire appeler ces clients avant d'envoyer un technicien.",
    evidence: doubtful.slice(0, SHOWN).map((v) => ({ sourceIds: [v.id, ...v.preflight.necessity.evidence], text: `${v.customer.name}, ${day(v.date)} : ${v.expectedPart}` })),
    caution: "Ce sont des indices. Aucune visite n'est annulée sans l'accord de la régulation.",
  });

  // One recorded unit can only serve one job.
  const left = new Map<string, number>();
  const ready = open.filter((v) => {
    const part = v.preflight.parts[0];
    if (v.status !== "awaiting_part" || v.preflight.necessity.status !== "needed" || !part?.stock.length) return false;
    const n = left.get(part.ref) ?? part.stock.reduce((s, x) => s + x.qty, 0);
    left.set(part.ref, n - 1);
    return n > 0;
  });
  if (ready.length) out.push({
    id: "REC-pieces-en-stock", count: ready.length, amount: null, owner: "Magasin",
    title: `${plural(ready.length, "visite attend une pièce notée", "visites attendent une pièce notée")} dans notre stock`,
    why: "Le planning attend une livraison, mais la pièce est enregistrée dans un magasin ou un véhicule.",
    action: "Faire vérifier la pièce sur place, puis la réserver ou la transférer.",
    evidence: ready.slice(0, SHOWN).map((v) => ({ sourceIds: [v.id, v.originId!], text: `${v.customer.name}, ${day(v.date)} : ${v.preflight.parts[0].ref}, ${v.preflight.parts[0].stock[0].place} (${v.preflight.parts[0].stock[0].qty})` })),
    caution: `Stock enregistré au ${day(SNAPSHOT_DATE)}, non vérifié physiquement.`,
  });

  const due = toInvoice();
  if (due.length) out.push({
    id: "REC-factures-a-faire", count: due.length, owner: "Comptabilité",
    amount: { value: Math.round(due.reduce((s, v) => s + v.total, 0) * 100) / 100, label: "HT estimé selon la grille tarifaire" },
    title: `${plural(due.length, "dépannage terminé", "dépannages terminés")} depuis plus de deux semaines, sans facture retrouvée`,
    why: `Après six semaines, la règle interne ne permet plus de facturer. Première limite : le ${day(due[0].deadline)}.`,
    action: "Contrôler ces dossiers dans l'ordre des dates limites, puis facturer ceux qui doivent l'être.",
    evidence: due.slice(0, SHOWN).map((v) => ({ sourceIds: [v.id], text: `${v.customer}, fait le ${day(v.date)}, limite le ${day(v.deadline)}` })),
    caution: "Montant estimé. Vérifier d'abord la garantie, le contrat et une facture sans numéro de bon.",
  });

  const paris = DATA.overdue.Paris;
  if (paris?.count) out.push({
    id: "REC-relances", count: paris.count, owner: "Recouvrement",
    amount: { value: paris.totalTTC, label: "TTC à encaisser, déjà facturé" },
    title: `${paris.count} factures en retard sans relance à Paris`,
    why: "L'échéance est passée et aucune relance n'est enregistrée.",
    action: `Relancer d'abord les ${paris.top.length} clients qui doivent le plus. Les lettres sont déjà écrites.`,
    evidence: paris.top.slice(0, SHOWN).map((c) => ({ sourceIds: c.invoices, text: `${c.customer} : ${c.totalTTC.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} TTC` })),
    caution: `C'est de la trésorerie, pas un gain. Lyon n'est pas compté : le champ relance y est vide sur ${DATA.overdue.Lyon?.blank ?? 0} factures en retard.`,
  });

  const toRaise = open.filter((v) => !doubtful.includes(v) && v.preflight.concerns.length);
  if (toRaise.length) out.push({
    id: "REC-points-ouverts", count: toRaise.length, amount: null, owner: "Régulation",
    title: `${plural(toRaise.length, "visite prévue", "visites prévues")} chez un client avec un point resté ouvert`,
    why: "Un technicien a noté un défaut sans suite retrouvée, ou un contrôle d'étanchéité est à vérifier.",
    action: "Ajouter le point à la fiche du technicien, puisqu'il sera déjà sur place.",
    evidence: toRaise.slice(0, SHOWN).map((v) => ({ sourceIds: [v.id, v.preflight.concerns[0].sourceId], text: `${v.customer.name}, ${day(v.date)} : ${v.preflight.concerns[0].text}` })),
    caution: "Ce sont des points notés, pas des pannes prédites. Tout travail en plus demande l'accord du client.",
  });

  const pending = drafts.filter((d) => d.status === "pending");
  return {
    snapshotDate: SNAPSHOT_DATE, performance,
    recommendations: out.map((r): Recommendation => {
      const last = approvals.filter((a) => a.target === "recommendation" && a.targetId === r.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      return { ...r, status: last?.decision ?? "pending" };
    }),
    pendingDocuments: { count: pending.length, totalHT: Math.round(pending.reduce((s, d) => s + (d.totalHT ?? 0), 0) * 100) / 100 },
  };
}
