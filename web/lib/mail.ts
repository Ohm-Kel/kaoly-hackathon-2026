/** The "something to approve" email. Server-side only. Two fixed addresses, never one typed by a visitor:
 *  DEMO_EMAIL plays the office and the CEO, DEMO_CLIENT_EMAIL plays every customer. */
import type { Doc } from "./db/documents";
import { list, put } from "./db/store";
import { dossierMail, dossierPdf, type Dossier } from "./dossier";
import type { LateLetter } from "./relances";
import { clientToken } from "./session";
import type { Client, Company, Draft, JobDoc, JobRow, MailNotice, Visit } from "./types";
import { euros, OUTCOME } from "./ui/labels";
import type { Report } from "./types";

const env = (name: string) => process.env[name]?.trim() || null;
const html = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
const LEVEL = { green: "Prêt à valider", orange: "À regarder", red: "À corriger" };
const HOUR = 3_600_000, PER_HOUR = 30; // this site is public: never let visitors flood the mailbox

export function approvalMail(visit: Visit, report: Report, drafts: Draft[], base: string) {
  const total = (d: Draft) => d.totalHT === null ? "prix à saisir" : `${euros(d.totalHT)} HT${d.kind === "quote" ? " (proposé)" : ""}`;
  const name = (d: Draft) => d.kind === "invoice" ? "Facture" : "Devis";
  const points = [...new Set(drafts.flatMap((d) => d.checks.filter((c) => c.level !== "green").map((c) => c.text)))];
  const link = `${base}/bureau?document=${encodeURIComponent(drafts[0].id)}`;
  const subject = `À valider : ${drafts.map((d) => `${name(d).toLowerCase()} ${total(d)}`).join(" et ")}, ${visit.customer.name}`;
  const facts = [`${OUTCOME[report.outcome]} par ${visit.technician.name} (${visit.branch})`, visit.equipment ? `${visit.equipment.type}, ${visit.equipment.brand}` : null].filter((x): x is string => !!x);
  const dossier: Dossier = { company: "Brévane Froid & Cuisine", customer: visit.customer.name, facts: [...facts, `Intervention ${visit.id}`, ...(report.minutes ? [`Temps sur place : ${report.minutes} min`] : [])], technician: visit.technician.name,
    documents: drafts.map((d) => ({ title: name(d), lines: d.lines, totalHT: d.totalHT, checks: d.checks })), talk: report.transcript, told: report.observations };
  const more = dossierMail(dossier);
  const text = [visit.customer.name, ...facts, "", ...drafts.map((d) => `${name(d)} : ${total(d)} (${LEVEL[d.level]})`), ...(points.length ? ["", "À vérifier :", ...points.map((p) => `- ${p}`)] : []), "", `Ouvrir le document : ${link}`, "", more.text, "", "Rien n'est envoyé au client sans votre accord. Démonstration, entreprise fictive."].join("\n");
  const body = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#232522;max-width:520px">
<h1 style="font-size:20px;margin:0 0 4px">${html(visit.customer.name)}</h1><p style="margin:0 0 16px;color:#555">${facts.map(html).join("<br>")}</p>
${drafts.map((d) => `<p style="margin:0 0 8px"><b>${name(d)} : ${html(total(d))}</b><br>${LEVEL[d.level]}</p>`).join("")}
${points.length ? `<p style="margin:16px 0 4px"><b>À vérifier</b></p><ul style="margin:0;padding-left:20px">${points.map((p) => `<li>${html(p)}</li>`).join("")}</ul>` : ""}
<p style="margin:24px 0"><a href="${html(link)}" style="background:#2d2f2b;color:#fff;padding:12px 20px;border-radius:24px;text-decoration:none">Ouvrir le document</a></p>${more.html}
<p style="font-size:13px;color:#666">Rien n'est envoyé au client sans votre accord. Démonstration, entreprise fictive.</p></div>`;
  return { subject, text, html: body, file: { name: `conversation-et-calcul-${visit.id}.pdf`, content: dossierPdf(dossier) } };
}

type Letter = { subject: string; text: string; html: string; file?: { name: string; content: Buffer } };
export const siteUrl = () => `https://${env("VERCEL_PROJECT_PRODUCTION_URL") || "premier-passage.vercel.app"}`;
export const mailReady = () => !!(env("BREVO_API_KEY") && env("MAIL_FROM") && env("DEMO_EMAIL"));
/** Sends one letter to the demonstration mailbox. `id` names the notice, so that the same one is not repeated within `quiet` ms. Never throws. */
async function send(id: string, visitId: string, letter: Letter, quiet: number, sender = "Brévane IA", client = false): Promise<boolean> {
  const key = env("BREVO_API_KEY"), from = env("MAIL_FROM"), to = (client && env("DEMO_CLIENT_EMAIL")) || env("DEMO_EMAIL");
  if (!key || !from || !to) return false;
  try {
    const now = Date.now();
    const sent = (await list("follow_ups")).filter((m): m is MailNotice => "kind" in m && m.kind === "mail");
    if (sent.some((m) => m.id === id && now - Date.parse(m.sentAt) < quiet)) return false;
    if (sent.filter((m) => now - Date.parse(m.sentAt) < HOUR).length >= PER_HOUR) { console.error("Mail not sent: hourly limit"); return false; }
    if (id.startsWith("MAIL-ORG") && sent.filter((m) => m.id.startsWith("MAIL-ORG") && now - Date.parse(m.sentAt) < HOUR).length >= PER_HOUR / 2) return false; // leaves room for Brévane
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000),
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { name: sender, email: from }, to: [{ email: to }], subject: letter.subject, textContent: letter.text, htmlContent: letter.html, ...(letter.file && { attachment: [{ name: letter.file.name, content: letter.file.content.toString("base64") }] }) }),
    });
    if (!res.ok) { console.error("Mail refused", res.status, ((await res.json().catch(() => ({}))) as { code?: string }).code); return false; }
    await put("follow_ups", { id, visitId, kind: "mail", sentAt: new Date(now).toISOString() });
    return true;
  } catch (e) { console.error("Mail failed", (e as Error).message); return false; }
}
/** A plain letter: who it is for, a few lines, one button. */
function letter(subject: string, forWhom: string, title: string, lines: string[], button: [label: string, link: string], about = "Démonstration, entreprise fictive."): Letter {
  const note = `${about} Ce message est destiné à : ${forWhom}. Il arrive dans une boîte de démonstration.`;
  return { subject, text: [title, "", ...lines, "", `${button[0]} : ${button[1]}`, "", note].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#232522;max-width:520px"><h1 style="font-size:20px;margin:0 0 16px">${html(title)}</h1>${lines.map((l) => `<p style="margin:0 0 8px">${html(l)}</p>`).join("")}<p style="margin:24px 0"><a href="${html(button[1])}" style="background:#2d2f2b;color:#fff;padding:12px 20px;border-radius:24px;text-decoration:none">${html(button[0])}</a></p><p style="font-size:13px;color:#666">${html(note)}</p></div>` };
}

/** Tells the office that a report is ready. A mail problem never blocks the report itself. */
export async function mailOffice(visit: Visit, report: Report, drafts: Draft[]): Promise<void> {
  if (drafts.length) await send(`MAIL-${visit.id}`, visit.id, approvalMail(visit, report, drafts, siteUrl()), 30_000);
}
const name = (d: Draft) => (d.kind === "invoice" ? "Facture" : "Devis");
/** Documents nobody has decided on. The president gets the ones that wait for a signature or have waited too long. */
export function remindPeople(who: "bureau" | "direction", docs: Doc[], quiet: number) {
  const n = docs.length, total = docs.reduce((s, d) => s + (d.draft.totalHT ?? 0), 0), many = n > 1 ? "s" : "";
  const lines = [...docs].sort((a, b) => (b.draft.totalHT ?? 0) - (a.draft.totalHT ?? 0)).slice(0, 5).map(({ draft: d, visit }) => `${name(d)} ${d.totalHT === null ? "à chiffrer" : `${euros(d.totalHT)} HT`}, ${visit?.customer.name ?? d.visitId}`);
  const title = who === "direction" ? `${n} document${many} attend${n > 1 ? "ent" : ""} votre décision` : `${n} document${many} à valider au bureau`;
  return send(`MAIL-RAPPEL-${who}`, "", letter(`Rappel : ${title}`, who === "direction" ? "la présidente" : "le bureau", `${title}, ${euros(total)} HT au total`, [...lines, ...(n > 5 ? [`Et ${n - 5} autre${n > 6 ? "s" : ""}.`] : [])], ["Ouvrir les documents", `${siteUrl()}/bureau`]), quiet);
}
/** After the last unanswered call, a person takes over. */
export const mailNoReport = (visit: Visit, calls: number) => send(`MAIL-SANS-CR-${visit.id}`, visit.id, letter(`Compte rendu manquant : ${visit.customer.name}`, "le bureau", `${visit.technician.name} n'a pas donné son compte rendu`,
  [`Visite ${visit.id}, ${visit.customer.name}, créneau ${visit.slot.replace("-", " à ")}.`, `L'assistant a appelé ${calls} fois, sans compte rendu.`, "Cette visite ne peut pas encore être facturée : appelez le technicien."], ["Ouvrir les documents", `${siteUrl()}/bureau`]), HOUR);
/** The approved document, as the customer receives it. */
export const mailClient = (draft: Draft, customer: string) => send(`MAIL-CLIENT-${draft.id}`, draft.visitId, letter(`Brévane Froid & Cuisine : votre ${name(draft).toLowerCase()} de ${euros(draft.totalHT ?? 0)} HT`, `le client ${customer}`, `Bonjour, voici votre ${name(draft).toLowerCase()}`,
  [...draft.lines.filter((l) => l.amount > 0).map((l) => `${l.label} : ${euros(l.amount)} HT`), `Total : ${euros(draft.totalHT ?? 0)} HT`, ...(draft.kind === "quote" ? ["Vous pouvez l'accepter ou le refuser en un clic."] : [])],
  [draft.kind === "quote" ? "Voir et répondre au devis" : "Voir la facture", `${siteUrl()}/client/${clientToken(draft.id)}`]), 60_000, "Brévane Froid & Cuisine", true);

/* Other companies: the same letters under their own name. During the demonstration they also arrive in our mailbox only. */
const TRIAL = "Démonstration Premier Passage.";
const price = (d: JobDoc) => d.totalHT === null ? "prix à saisir" : `${euros(d.totalHT)} HT`;
const docName = (d: JobDoc) => d.key === "facture" ? "Facture" : "Devis";
export const mailCompanyOffice = async (c: Company, job: JobRow, client: Client, technician: string) => {
  if (!job.docs.length || !job.report) return false;
  const r = job.report, dossier: Dossier = { company: c.name, customer: client.name, facts: [`${OUTCOME[r.outcome]}, ${job.subject}`, `Visite ${job.ref}`, ...(r.minutes ? [`Temps sur place : ${r.minutes} min`] : [])], technician,
    documents: job.docs.map((d) => ({ title: docName(d), lines: d.lines, totalHT: d.totalHT, checks: d.checks })), talk: r.transcript ?? [], told: r.text };
  const base = letter(`À valider : ${job.docs.map((d) => `${docName(d).toLowerCase()} ${price(d)}`).join(" et ")}, ${client.name}`, `le bureau de ${c.name} (${c.office})`, client.name, [dossier.facts[0], ...job.docs.map((d) => `${docName(d)} : ${price(d)}`)], ["Ouvrir l'espace", `${siteUrl()}/espace`], TRIAL), more = dossierMail(dossier);
  return send(`MAIL-${job.id}`, c.id, { ...base, text: `${base.text}\n\n${more.text}`, html: `${base.html}<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#232522;max-width:520px">${more.html}</div>`, file: { name: `conversation-et-calcul-${job.ref}.pdf`, content: dossierPdf(dossier) } }, 30_000, c.name);
};
export const mailCompanyClient = (c: Company, job: JobRow, doc: JobDoc, client: Client) => send(`MAIL-${job.id}-${doc.key}`, c.id, letter(`${c.name} : votre ${docName(doc).toLowerCase()} de ${price(doc)}`, `le client ${client.name}${client.email ? ` (${client.email})` : ""}`, `Bonjour, voici votre ${docName(doc).toLowerCase()}`,
  [...doc.lines.map((l) => `${l.label} : ${euros(l.amount)} HT`), `Total : ${price(doc)}`], [doc.key === "devis" ? "Voir et répondre au devis" : "Voir la facture", `${siteUrl()}/client/${clientToken(`${job.id}#${doc.key}`)}`], TRIAL), 60_000, c.name, true);
export const mailCompanyReminder = (c: Company, who: "bureau" | "direction", lines: string[], quiet: number) => {
  const title = `${lines.length} point${lines.length > 1 ? "s attendent" : " attend"} ${who === "bureau" ? "le bureau" : "votre décision"}`;
  return send(`MAIL-${c.id}-rappel-${who}`, c.id, letter(`Rappel : ${title}`, who === "bureau" ? `le bureau de ${c.name} (${c.office})` : `la direction de ${c.name} (${c.ceo})`, title, [...lines.slice(0, 8), ...(lines.length > 8 ? [`Et ${lines.length - 8} de plus.`] : [])], ["Ouvrir l'espace", `${siteUrl()}/espace`], TRIAL), quiet, c.name);
};
/** A payment reminder, after a person has read it. */
export const mailLate = (l: LateLetter) => send(`MAIL-RELANCE-${l.customerId}`, "", { subject: l.subject, text: [...l.body, "", lateNote(l)].join("\n\n"),
  html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#232522;max-width:560px">${l.body.map((p) => `<p>${html(p).replace(/\n/g, "<br>")}</p>`).join("")}<p style="font-size:13px;color:#666">${html(lateNote(l))}</p></div>` }, 24 * HOUR, "Brévane Froid & Cuisine", true);
const lateNote = (l: LateLetter) => `Démonstration, entreprise fictive. Ce message est destiné au client ${l.customer}. Il arrive dans une boîte de démonstration.`;
