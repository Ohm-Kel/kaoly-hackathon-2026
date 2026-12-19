/** Payment reminders for invoices already late. The words are fixed and the figures come from the files: no AI here. Server-side only. */
import { SNAPSHOT_DATE } from "./db/visits";
import { lateCustomers } from "./intelligence/lundi";
import { euros } from "./ui/labels";
export interface LateLetter { customerId: string; customer: string; totalTTC: number; count: number; days: number; firm: boolean; subject: string; body: string[] }
const fr = (d: string) => d.split("-").reverse().join("/");
const FIRM = 30; // days late from which the letter asks for a date
/** One letter per customer, however many invoices are late. */
export function lateLetter(c: (typeof lateCustomers)[number]): LateLetter {
  const days = Math.round((Date.parse(SNAPSHOT_DATE) - Date.parse(c.oldestDue)) / 86_400_000), firm = days >= FIRM, many = c.count > 1, total = euros(c.totalTTC);
  return { customerId: c.customerId, customer: c.customer, totalTTC: c.totalTTC, count: c.count, days, firm,
    subject: `${firm ? "Relance" : "Rappel"} : ${many ? `${c.count} factures échues` : `facture ${c.lines[0][0]} échue`}, ${total} TTC`,
    body: ["Bonjour,", `Sauf erreur de notre part, ${many ? "ces factures n'ont pas encore été réglées" : "cette facture n'a pas encore été réglée"} :`,
      c.lines.map(([id, due, ttc]) => `${id}, échue le ${fr(due)} : ${euros(ttc)} TTC`).join("\n"), ...(many ? [`Total : ${total} TTC.`] : []),
      firm ? "Merci de nous indiquer la date de votre règlement sous huit jours." : "Merci de prévoir ce règlement dans les prochains jours.",
      "Si vous avez déjà payé, ou si un point vous pose problème, répondez simplement à ce message.", "Brévane Froid & Cuisine, service comptabilité"] };
}
export const lateLetters = () => lateCustomers.map(lateLetter);
