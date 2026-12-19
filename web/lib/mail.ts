/** The "something to approve" email. Server-side only. The only address ever written to is DEMO_EMAIL. */
import { get, list, put } from "./db/store";
import type { Draft, MailNotice, Visit } from "./types";
import { euros, OUTCOME } from "./ui/labels";
import type { Report } from "./types";

const env = (name: string) => process.env[name]?.trim() || null;
const html = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
const LEVEL = { green: "Prêt à valider", orange: "À regarder", red: "À corriger" };
const HOUR = 3_600_000, PER_HOUR = 20; // this site is public: never let visitors flood the mailbox

export function approvalMail(visit: Visit, report: Report, drafts: Draft[], base: string) {
  const total = (d: Draft) => d.totalHT === null ? "prix à saisir" : `${euros(d.totalHT)} HT${d.kind === "quote" ? " (proposé)" : ""}`;
  const name = (d: Draft) => d.kind === "invoice" ? "Facture" : "Devis";
  const points = [...new Set(drafts.flatMap((d) => d.checks.filter((c) => c.level !== "green").map((c) => c.text)))];
  const link = `${base}/bureau?document=${encodeURIComponent(drafts[0].id)}`;
  const subject = `À valider : ${drafts.map((d) => `${name(d).toLowerCase()} ${total(d)}`).join(" et ")}, ${visit.customer.name}`;
  const facts = [`${OUTCOME[report.outcome]} par ${visit.technician.name} (${visit.branch})`, visit.equipment ? `${visit.equipment.type}, ${visit.equipment.brand}` : null].filter((x): x is string => !!x);
  const text = [visit.customer.name, ...facts, "", ...drafts.map((d) => `${name(d)} : ${total(d)} (${LEVEL[d.level]})`), ...(points.length ? ["", "À vérifier :", ...points.map((p) => `- ${p}`)] : []), "", `Ouvrir le document : ${link}`, "", "Rien n'est envoyé au client sans votre accord. Démonstration, entreprise fictive."].join("\n");
  const body = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#232522;max-width:520px">
<h1 style="font-size:20px;margin:0 0 4px">${html(visit.customer.name)}</h1><p style="margin:0 0 16px;color:#555">${facts.map(html).join("<br>")}</p>
${drafts.map((d) => `<p style="margin:0 0 8px"><b>${name(d)} : ${html(total(d))}</b><br>${LEVEL[d.level]}</p>`).join("")}
${points.length ? `<p style="margin:16px 0 4px"><b>À vérifier</b></p><ul style="margin:0;padding-left:20px">${points.map((p) => `<li>${html(p)}</li>`).join("")}</ul>` : ""}
<p style="margin:24px 0"><a href="${html(link)}" style="background:#2d2f2b;color:#fff;padding:12px 20px;border-radius:24px;text-decoration:none">Ouvrir le document</a></p>
<p style="font-size:13px;color:#666">Rien n'est envoyé au client sans votre accord. Démonstration, entreprise fictive.</p></div>`;
  return { subject, text, html: body };
}

/** Tells the office that a report is ready. A mail problem never blocks the report itself. */
export async function mailOffice(visit: Visit, report: Report, drafts: Draft[]): Promise<void> {
  const key = env("BREVO_API_KEY"), from = env("MAIL_FROM"), to = env("DEMO_EMAIL");
  if (!key || !from || !to || !drafts.length) return;
  try {
    const id = `MAIL-${visit.id}`, now = Date.now();
    const sent = (await list("follow_ups")).filter((m): m is MailNotice => "kind" in m && m.kind === "mail");
    const before = await get("follow_ups", id);
    if (before && "kind" in before && before.kind === "mail" && now - Date.parse(before.sentAt) < 30_000) return;
    if (sent.filter((m) => now - Date.parse(m.sentAt) < HOUR).length >= PER_HOUR) return console.error("Mail not sent: hourly limit");
    const host = env("VERCEL_PROJECT_PRODUCTION_URL") || "premier-passage.vercel.app";
    const mail = approvalMail(visit, report, drafts, `https://${host}`);
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000),
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { name: "Brévane IA", email: from }, to: [{ email: to }], subject: mail.subject, textContent: mail.text, htmlContent: mail.html }),
    });
    if (!res.ok) return console.error("Mail refused", res.status, ((await res.json().catch(() => ({}))) as { code?: string }).code);
    await put("follow_ups", { id, visitId: visit.id, kind: "mail", sentAt: new Date(now).toISOString() });
  } catch (e) { console.error("Mail failed", (e as Error).message); }
}
