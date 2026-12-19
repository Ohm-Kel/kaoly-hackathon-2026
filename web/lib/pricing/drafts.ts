/** Turns a technician report into drafts for a person to approve. Nothing is ever sent from here. */
import type { Check, Draft, Level, Report, Visit } from "../types";
import { UNSURE } from "../ui/labels";
import { PARTS, priceVisit } from "./engine";

const worst = (checks: Check[]): Level =>
  checks.some((c) => c.level === "red") ? "red" : checks.some((c) => c.level === "orange") ? "orange" : "green";

export function buildDrafts(visit: Visit, report: Report): Draft[] {
  if (report.outcome === "not_finished") return [];
  const base = {
    visitId: visit.id, reportId: report.id, status: "pending" as const,
    decidedBy: null, decidedAt: null, createdAt: report.createdAt,
  };
  const absent = report.outcome === "client_absent";
  const checks: Check[] = [];
  const add = (level: Level, text: string) => checks.push({ level, text });

  const unknown = report.parts.filter((p) => !PARTS[p.ref]);
  for (const p of unknown) add("red", `Pièce inconnue au catalogue : ${p.ref}`);
  if (!absent && ["depannage", "revisite"].includes(visit.type)) {
    if (!report.minutes) add("red", "Durée sur place manquante");
    else if (report.minutes > 240) add("orange", "Durée supérieure à 4 heures : à confirmer");
    else add("green", "Durée sur place renseignée");
  }
  const unsure = report.parts.filter((p) => !p.certain && PARTS[p.ref]);
  for (const p of unsure) add("red", `Référence à confirmer : ${PARTS[p.ref][0]} (${p.ref})`);
  // Set by the voice conversation when the technician names a part without its exact reference.
  const unidentified = report.summary?.startsWith(UNSURE) ?? false;
  if (unidentified) add("red", "Pièce citée sans référence exacte : elle n'est pas encore facturée. Corrigez le compte rendu pour la confirmer");
  if (report.parts.length && !unknown.length && !unsure.length && !unidentified) add("green", "Pièces trouvées au catalogue");
  if (visit.expectedPart && report.outcome === "repaired" && !report.parts.some((p) => p.ref === visit.expectedPart))
    add("orange", `La pièce prévue (${PARTS[visit.expectedPart]?.[0] ?? visit.expectedPart}) n'est pas dans le compte rendu`);
  // Maintenance, leak checks and installations have no parts line: never let a fitted part go unbilled in silence.
  if (!absent && report.parts.length && !["depannage", "revisite"].includes(visit.type))
    add("orange", "Pièce posée pendant une visite sans ligne de pièces : vérifier s'il faut la facturer à part");
  add("green", visit.contract ? `Contrat ${visit.contract.plan} actif sur cet appareil` : "Aucun contrat actif sur cet appareil");

  const { lines, totalHT } = priceVisit({
    branch: visit.branch, plan: visit.contract?.plan ?? null, type: visit.type, clientAbsent: absent,
    minutes: report.minutes, parts: report.parts.filter((p) => PARTS[p.ref]),
  });
  const drafts: Draft[] = [{ ...base, id: `FAC-${visit.id}`, kind: "invoice", lines, totalHT, checks, level: worst(checks) }];

  if (report.outcome === "replace") {
    const quoteChecks: Check[] = [{ level: "red", text: "Prix à saisir : il n'existe pas de tarif catalogue pour un appareil neuf" }];
    drafts.push({
      ...base, id: `DEV-${visit.id}`, kind: "quote", totalHT: null, checks: quoteChecks, level: "red",
      lines: [{ label: `Remplacement : ${visit.equipment?.type ?? "appareil"}`, detail: "Fourniture, pose et reprise de l'ancien appareil", amount: 0 }],
    });
  }
  return drafts;
}
