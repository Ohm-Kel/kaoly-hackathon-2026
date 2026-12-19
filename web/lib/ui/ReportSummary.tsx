import { Check, CircleAlert } from "lucide-react";
import type { ReportFacts } from "../types";
import { Facts } from "./kit";
import { CHECKED, OUTCOME, UNSURE } from "./labels";

/** What the technician confirms and what the office approves: the same fields, always all visible. */
export function ReportSummary({ report, label }: { report: ReportFacts; label: (ref: string) => string }) {
  const { outcome, minutes, parts, summary, observations } = report;
  const unsure = summary?.startsWith(UNSURE), checked = summary?.startsWith(CHECKED);
  const work = unsure ? summary!.slice(UNSURE.length) : checked ? summary!.slice(CHECKED.length) : summary;
  const alert = (text: string) => <span className="mt-0.5 flex items-start gap-1.5 font-medium text-bad-ink"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{text}</span>;
  return <Facts strong items={[
    ["Résultat", OUTCOME[outcome]],
    ["Temps sur place", minutes ? `${minutes} min` : "Non précisé"],
    ["Travail effectué", <>{work?.trim() || "Non précisé"}{unsure && alert("Pièce sans référence exacte, à vérifier au bureau")}
      {checked && <span className="mt-0.5 flex items-center gap-1.5 text-good-ink"><Check className="size-4 shrink-0" aria-hidden />Pièces vérifiées par le bureau</span>}</>],
    ["Pièces posées", parts.length ? <ul className="grid gap-1">{parts.map((p) => <li key={p.ref}>{p.ref.startsWith("FLUID-") ? `${p.qty.toLocaleString("fr-FR")} kg` : `${p.qty} ×`} {label(p.ref)} <span className="text-mute">({p.ref})</span>
      {!p.certain && alert("Référence à confirmer")}</li>)}</ul> : unsure ? "Aucune avec référence" : "Aucune"],
    ["Remarques", observations?.trim() || "Aucune"],
  ]} />;
}
