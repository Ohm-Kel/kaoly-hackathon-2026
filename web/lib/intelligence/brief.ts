import type { InterventionPacket } from "@/lib/types";
import { TYPE } from "@/lib/ui/labels";
import { partLabel } from "@/lib/intelligence/parts";

/** Keep field notes attributed. Preflight contains suggestions, no approvals. */
export function buildBrief(visit: InterventionPacket): string {
  const { equipment, history, preflight: { necessity, parts, concerns } } = visit;
  const lines = [
    equipment ? [equipment.type, equipment.brand, equipment.model, equipment.id, equipment.location].filter(Boolean).join(" · ")
      : "Équipement à identifier sur place.",
    [TYPE[visit.type], visit.problem ?? (visit.type === "depannage" ? "Symptôme non renseigné" : null)].filter(Boolean).join(" — "),
  ];
  if (visit.status === "cancelled") lines.unshift("Visite annulée.");
  if (necessity.status === "to_check") lines.push(necessity.reason);

  const last = history.find(h => h.note && !h.note.startsWith("[Autre machine"));
  if (last && (necessity.status === "needed" || !necessity.evidence.includes(last.sourceId))) {
    lines.push(`Note du ${last.date.split("-").reverse().join("/")} — ${last.note}`);
  }
  const suggestions = parts.flatMap(({ ref }) => {
    const label = partLabel(ref);
    return label ? [`${label} (${ref})`] : [];
  });
  if (suggestions.length) lines.push(`Pièces possibles, disponibilité à vérifier — ${suggestions.join(", ")}`);
  if (concerns.length) lines.push(`Point signalé, hors travaux validés — ${concerns[0].text}`);
  return lines.join("\n");
}
