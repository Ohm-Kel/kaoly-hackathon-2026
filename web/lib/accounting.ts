/** Approved documents as a file that Excel opens directly and that Sage or EBP can import: semicolons, French dates and amounts, one document per line. */
export interface Entry { id: string; kind: "invoice" | "quote"; visitId: string; client: { id: string; name: string } | null; lines: { label: string }[]; totalHT: number | null; decidedAt: string | null; clientAnswer?: string | null }
const TITLES = ["N° pièce", "Nature", "Date", "Code client", "Client", "Réf. bon", "Objet", "Total HT", "Réponse du client"];
/** A spreadsheet must never read a customer's name as a formula. */
const cell = (s: string) => `"${(/^[\s]*[=+\-@]/.test(s) ? `'${s}` : s).replace(/[\r\n]+/g, " ").replaceAll('"', '""')}"`;
const day = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "";
const ANSWER: Record<string, string> = { accepted: "Accepté", declined: "Refusé" };
export const toCsv = (entries: Entry[]) => "\uFEFF" + [TITLES.map(cell).join(";"), ...entries.map((d) => [
  ...[d.id, d.kind === "invoice" ? "Facture" : "Devis", day(d.decidedAt), d.client?.id ?? "", d.client?.name ?? "", d.visitId, d.lines.map((l) => l.label).join(", ")].map(cell),
  d.totalHT === null ? "" : d.totalHT.toFixed(2).replace(".", ","), cell(ANSWER[d.clientAnswer ?? ""] ?? ""),
].join(";"))].join("\r\n") + "\r\n";
export const csvFile = (entries: Entry[]) => new Response(toCsv(entries), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="documents-valides.csv"', "cache-control": "no-store" } });
