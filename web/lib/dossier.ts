/** What the office needs to check a document: how each figure was found, and every word of the conversation. */
import { pdf, type Line } from "./pdf";
import type { Check, DraftLine, Message } from "./types";
import { euros } from "./ui/labels";
export interface Dossier { company: string; customer: string; facts: string[]; documents: { title: string; lines: DraftLine[]; totalHT: number | null; checks: Check[] }[]; talk: Message[]; told: string | null; technician: string; missing?: string }
const price = (n: number | null) => n === null ? "prix à saisir" : `${euros(n)} HT`;
const CALC = "Comment les montants sont calculés", TALK = "La conversation";
const none = (d: Dossier) => d.told ? `Pas d'appel : ${d.technician} a écrit « ${d.told} ».` : "Pas d'appel : le compte rendu a été rempli à la main.";
const who = (d: Dossier, m: Message) => m.role === "assistant" ? "Assistant" : d.technician;

export function dossierPdf(d: Dossier): Buffer {
  const lines: Line[] = [{ text: d.company, soft: true }, { text: d.customer, bold: true, size: 18 }, ...d.facts.map((text) => ({ text, soft: true })), { text: CALC, bold: true, size: 14, gap: 18 }];
  for (const doc of d.documents) {
    lines.push({ text: doc.title, bold: true, gap: 10 });
    for (const l of doc.lines) lines.push({ text: l.label, right: doc.totalHT === null ? undefined : euros(l.amount), gap: 5 }, { text: l.detail, soft: true, size: 9.5 });
    lines.push({ text: "Total", right: price(doc.totalHT), bold: true, gap: 6 });
    for (const c of doc.checks) lines.push({ text: `${c.level === "green" ? "Vérifié" : "À vérifier"} : ${c.text}`, size: 9.5, gap: 3 });
  }
  lines.push({ text: TALK, bold: true, size: 14, gap: 20 });
  if (!d.talk.length) lines.push({ text: none(d), gap: 6 });
  for (const m of d.talk) { lines.push({ text: who(d, m), bold: true, size: 9.5, gap: 8, soft: m.role === "assistant" }); for (const text of m.text.split("\n")) lines.push({ text, indent: 10 }); }
  lines.push({ text: "Les prix viennent des tarifs enregistrés, jamais de l'assistant. Démonstration.", soft: true, size: 9, gap: 22 });
  return pdf(lines);
}
const html = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** The same things in the message itself, for someone who reads it on a phone. */
export function dossierMail(d: Dossier): { text: string; html: string } {
  const h = (t: string) => `<h2 style="font-size:17px;margin:24px 0 8px">${t}</h2>`;
  return {
    text: [CALC, ...d.documents.flatMap((x) => ["", x.title, ...x.lines.map((l) => `- ${l.label} : ${x.totalHT === null ? "prix à saisir" : euros(l.amount)} (${l.detail})`), `Total : ${price(x.totalHT)}`]), "", TALK, ...(d.talk.length ? d.talk.map((m) => `${who(d, m)} : ${m.text}`) : [none(d)])].join("\n"),
    html: h(CALC) + d.documents.map((x) => `<p style="margin:12px 0 4px"><b>${html(x.title)}</b></p><table style="width:100%;border-collapse:collapse;font-size:15px">${x.lines.map((l) => `<tr><td style="padding:6px 8px 6px 0;border-top:1px solid #ddd">${html(l.label)}<br><span style="color:#666;font-size:13px">${html(l.detail)}</span></td><td style="padding:6px 0;border-top:1px solid #ddd;text-align:right;white-space:nowrap;vertical-align:top">${x.totalHT === null ? "" : html(euros(l.amount))}</td></tr>`).join("")}<tr><td style="padding:6px 0;border-top:2px solid #999"><b>Total</b></td><td style="padding:6px 0;border-top:2px solid #999;text-align:right;white-space:nowrap"><b>${html(price(x.totalHT))}</b></td></tr></table>`).join("")
      + h(TALK) + (d.talk.length ? d.talk.map((m) => `<p style="margin:0 0 8px;padding:8px 12px;border-radius:12px;background:${m.role === "assistant" ? "#f1f1ee" : "#e4ecdf"}"><b style="font-size:13px;color:#555">${html(who(d, m))}</b><br>${html(m.text).replace(/\n/g, "<br>")}</p>`).join("") : `<p>${html(none(d))}</p>`),
  };
}
