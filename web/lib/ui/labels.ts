import type { Outcome, VisitStatus, VisitType } from "../types";
export const TYPE: Record<VisitType, string> = { depannage: "Dépannage", revisite: "Retour", preventive: "Entretien", controle_etancheite: "Contrôle d'étanchéité", installation: "Installation", visite_devis: "Visite pour devis" };
export const STATUS: Record<VisitStatus, string> = { scheduled: "Prévue", needs_review: "À vérifier", ready: "Prête", in_progress: "En cours", awaiting_part: "Attend une pièce", awaiting_report: "Attend le compte rendu", report_submitted: "Compte rendu reçu", completed: "Terminée", cancelled: "Annulée" };
export const OUTCOME: Record<Outcome, string> = { repaired: "Réparé", part_needed: "Pièce à commander", replace: "Appareil à remplacer", not_finished: "Pas fini", client_absent: "Client absent", unresolved: "Pas résolu" };
export const PRIORITY = { P1: "Urgent", P2: "Gênant", P3: "Normal" } as const;
export const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
export const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
/** Written at the start of the summary when a part was named without its exact reference. */
export const UNSURE = "Référence incertaine, à vérifier au bureau — ";
export const CHECKED = "Pièces vérifiées par le bureau — ";
