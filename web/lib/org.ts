/** The private workspace of a company that signs up. Every read goes through listOf(company): one company never sees another. Server-side only. */
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { after } from "next/server";
import { z } from "zod";
import { ClientsBody, Email, newRef, plain, Ref, sortClients, text } from "./clients";
import { keys } from "./connect";
import { ReportError } from "./db/reports";
import { companies, get, listOf, putAll, swap } from "./db/store";
import { mailCompanyClient, mailCompanyOffice, mailCompanyReminder } from "./mail";
import { billedHours, duration } from "./pricing/engine";
import { AccessError, brevanePassword, clientToken, reportToken, sessionOf } from "./session";
import { DEFAULTS, dueReminders } from "./rules";
import { agrees } from "./intelligence/conversation";
import { readDictation } from "./intelligence/dictation";
import type { Check, Client, ClientRow, Company, CompanyInfo, ConversationReply, Draft, Item, Job, JobDoc, JobReport, JobRow, Message, ReportFacts, Tech, TechRow } from "./types";
import { euros, OUTCOME } from "./ui/labels";
const scrypt = promisify(scryptCallback) as (p: string, salt: string, n: number) => Promise<Buffer>;
const MAX = { clients: 300, techs: 40, jobs: 400 };
const cents = (n: number) => Math.round(n * 100) / 100;
const money = (max: number) => z.number().min(0).max(max).transform(cents);

/* ---------- Accounts ---------- */
const slug = (name: string) => plain(name).replace(/ /g, "-").slice(0, 50);
const idOf = (name: string) => `ORG-${slug(name)}`;
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const isBrevane = (name: string) => /^brevane(-|$)/.test(slug(name));
const Name = z.string().trim().min(2, "le nom de l'entreprise manque").max(60);
const Sites = z.array(z.string().trim().min(1).max(40)).max(10).transform((s) => s.length ? [...new Set(s)] : ["Siège"]);
const contact = z.email("adresse e-mail incorrecte").max(120);
export const SignUp = z.object({ name: Name, password: z.string().min(8, "8 caractères au minimum").max(100), ceo: contact, office: contact, sites: Sites, hour: money(1000), travel: money(1000) });
export async function createCompany(b: z.infer<typeof SignUp>): Promise<Company> {
  if (!slug(b.name)) throw new ReportError(422, "Le nom doit contenir des lettres ou des chiffres");
  const salt = randomBytes(16).toString("hex"), id = idOf(b.name), { password, ...info } = b;
  const row: Company = { ...info, items: [], id, visitId: id, kind: "org", rev: crypto.randomUUID(), salt, hash: (await scrypt(password, salt, 32)).toString("hex"), fails: 0, lockedUntil: 0, createdAt: new Date().toISOString() };
  if (isBrevane(b.name) || !(await putAll([row], true)).length) throw new ReportError(409, "Un compte porte déjà ce nom : connectez-vous");
  return row;
}
/** null means Brévane. The same message for a wrong name and a wrong password. */
export async function logIn(name: string, password: string): Promise<Company | null> {
  const wrong = new AccessError(401, "Nom d'entreprise ou mot de passe incorrect");
  if (isBrevane(name)) { if (same(password, brevanePassword())) return null; throw wrong; }
  const row = await get("follow_ups", idOf(name)), company = row && "kind" in row && row.kind === "org" ? row : null;
  const hash = await scrypt(password, company?.salt ?? "none", 32);
  if (!company) throw wrong;
  if (company.lockedUntil > Date.now()) throw new AccessError(403, "Trop d'essais : réessayez dans cinq minutes");
  if (!timingSafeEqual(hash, Buffer.from(company.hash, "hex"))) {
    const fails = company.fails + 1;
    await swap(company, { ...company, fails: fails >= 8 ? 0 : fails, lockedUntil: fails >= 8 ? Date.now() + 5 * 60_000 : 0 });
    throw wrong;
  }
  if (company.fails) await swap(company, { ...company, fails: 0 });
  return company;
}
export function companyOf(req: Request): string {
  const s = sessionOf(req);
  if (s?.role !== "entreprise" || !s.company) throw new AccessError(401, "Connectez-vous d'abord");
  return s.company;
}

/* ---------- The workspace ---------- */
async function load(id: string) {
  const rows = await listOf(id), company = rows.find((r): r is Company => r.kind === "org");
  if (!company) throw new AccessError(401, "Ce compte n'existe plus");
  const newest = <T extends { createdAt: string }>(a: T[]) => a.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  return { company, clients: newest(rows.filter((r): r is ClientRow => r.kind === "client")), techs: newest(rows.filter((r): r is TechRow => r.kind === "org-tech")), jobs: newest(rows.filter((r): r is JobRow => r.kind === "org-job")) };
}
type Space = Awaited<ReturnType<typeof load>>;
const jobId = (company: string, ref: string) => `${company}/V/${ref}`;
async function loadJob(id: string) {
  const space = await load(id.split("/")[0]), job = space.jobs.find((j) => j.id === id);
  const client = space.clients.find((c) => c.ref === job?.clientRef);
  if (!job || !client) throw new ReportError(404, "Cette page n'est plus disponible");
  return { ...space, job, client, tech: space.techs.find((t) => t.ref === job.techRef) ?? null };
}

/** Was the same work already done for this customer in the last 60 days? It flags; a person decides. */
export function alreadyDone(jobs: Job[], j: { ref?: string; clientRef: string; subject: string; date: string }): Job | null {
  const from = new Date(Date.parse(j.date) - 60 * 86_400_000).toISOString().slice(0, 10);
  return jobs.find((o) => o.ref !== j.ref && o.clientRef === j.clientRef && o.report?.outcome === "repaired" && plain(o.subject) === plain(j.subject) && o.date <= j.date && o.date >= from) ?? null;
}
const advice = (jobs: Job[], j: Parameters<typeof alreadyDone>[1]) => {
  const twin = alreadyDone(jobs, j);
  return twin ? { needed: "to_check" as const, reason: `Même travail déjà fait chez ce client le ${twin.date.split("-").reverse().join("/")} (${twin.ref}). Appelez avant de partir.`, proof: [twin.ref] }
    : { needed: "needed" as const, reason: "Aucun passage récent pour le même travail.", proof: [] as string[] };
};
export interface SpaceView {
  company: CompanyInfo; keys: Awaited<ReturnType<typeof keys>>; clients: Client[]; techs: Tech[];
  jobs: (Job & { client: string; tech: string; advice: ReturnType<typeof advice>; reportLink: string; clientLinks: Partial<Record<JobDoc["key"], string>> })[];
}
const bare = <T extends { id: string; visitId: string; kind: string }>({ id: _, visitId: __, kind: ___, ...rest }: T) => rest;
const jobOf = ({ rev: _, reads: __, ...j }: Omit<JobRow, "id" | "visitId" | "kind">): Job => j;
function view(s: Space) {
  return s.jobs.map((row) => ({ ...jobOf(bare(row)), client: s.clients.find((c) => c.ref === row.clientRef)?.name ?? row.clientRef, tech: s.techs.find((t) => t.ref === row.techRef)?.name ?? row.techRef,
    advice: advice(s.jobs, row), reportLink: `/rapport/${reportToken(row.id)}`, clientLinks: Object.fromEntries(row.docs.filter((d) => d.status === "approved").map((d) => [d.key, `/client/${clientToken(`${row.id}#${d.key}`)}`])) }));
}
export async function space(id: string): Promise<SpaceView> {
  const [s, k] = await Promise.all([load(id), keys(id)]), { name, ceo, office, sites, hour, travel, items, createdAt } = s.company;
  return { company: { name, ceo, office, sites, hour, travel, items, createdAt }, keys: k, clients: s.clients.map(bare), techs: s.techs.map(bare), jobs: view(s) };
}

export async function saveClients(id: string, json: unknown) {
  const input = ClientsBody.parse(json), s = await load(id);
  const sites = s.company.sites, bad = input.find((c) => c.site && !sites.includes(c.site));
  if (bad) throw new ReportError(400, `Agence inconnue : ${bad.site}. Les vôtres : ${sites.join(", ")}`);
  const { save, ...done } = sortClients(input, s.clients, (x) => x ?? sites[0], "C");
  if (s.clients.length + done.created.length > MAX.clients) throw new ReportError(409, `${MAX.clients} clients au maximum pendant l'essai`);
  await putAll(save.map((c) => ({ ...c, id: `${id}/C/${c.ref}`, visitId: id, kind: "client" as const })));
  return done;
}
const TechBody = z.object({ name: z.string().trim().min(1, "le nom du technicien manque").max(80), phone: text(30), site: text(40) });
export async function saveTech(id: string, json: unknown) {
  const b = TechBody.parse(json), s = await load(id);
  if (s.techs.length >= MAX.techs) throw new ReportError(409, `${MAX.techs} techniciens au maximum pendant l'essai`);
  if (b.site && !s.company.sites.includes(b.site)) throw new ReportError(400, "Agence inconnue");
  const ref = newRef("T");
  await putAll([{ ...b, site: b.site ?? s.company.sites[0], ref, createdAt: new Date().toISOString(), id: `${id}/T/${ref}`, visitId: id, kind: "org-tech" }]);
  return { ref };
}
const JobBody = z.object({ id: Ref.nullish(), client: z.string(), technician: z.string(), date: z.iso.date("date attendue : 2026-12-19"), slot: text(20), subject: z.string().trim().min(1, "le travail à faire manque").max(120), problem: text(400) });
export async function planJob(id: string, json: unknown) {
  const b = JobBody.parse(json), s = await load(id);
  if (!s.clients.some((c) => c.ref === b.client)) throw new ReportError(404, "Client inconnu : ajoutez-le d'abord");
  const tech = s.techs.find((t) => t.ref === b.technician) ?? s.techs.find((t) => plain(t.name) === plain(b.technician));
  if (!tech) throw new ReportError(404, "Technicien inconnu : ajoutez-le d'abord");
  if (s.jobs.length >= MAX.jobs) throw new ReportError(409, `${MAX.jobs} visites au maximum pendant l'essai`);
  const ref = b.id ?? newRef("V"), job = { ref, clientRef: b.client, techRef: tech.ref, date: b.date, slot: b.slot, subject: b.subject, problem: b.problem };
  if (!(await putAll([{ ...job, createdAt: new Date().toISOString(), report: null, docs: [], rev: crypto.randomUUID(), reads: 0, id: jobId(id, ref), visitId: id, kind: "org-job" }], true)).length) throw new ReportError(409, `La visite ${ref} existe déjà`);
  return { id: ref, client: b.client, technician: tech.ref, date: b.date, slot: b.slot, subject: b.subject, ...advice(s.jobs, job) };
}
const SettingsBody = z.object({ ceo: contact, office: contact, hour: money(1000), travel: money(1000), items: z.array(z.object({ label: z.string().trim().min(1).max(80), price: money(100_000) })).max(60) });
export async function saveSettings(id: string, json: unknown) {
  const b = SettingsBody.parse(json), { company } = await load(id);
  const items: Item[] = b.items.map((i) => ({ ...i, ref: slug(i.label).toUpperCase() }));
  if (items.some((i) => !i.ref) || new Set(items.map((i) => i.ref)).size !== items.length) throw new ReportError(422, "Deux lignes de prix portent le même nom");
  if (!(await swap(company, { ...company, ...b, items }))) throw new ReportError(409, "Les réglages viennent de changer. Rechargez la page");
  return { saved: true };
}

/* ---------- Report, price, approval ---------- */
export const JobReportBody = z.object({ outcome: z.enum(["repaired", "part_needed", "replace", "not_finished", "client_absent", "unresolved"]), minutes: z.number().int().min(1).max(1440).nullable().default(null),
  items: z.array(z.object({ ref: z.string().max(60), qty: z.number().int().min(1).max(50).default(1) })).max(20).default([]), unlisted: text(200), text: text(2000),
  transcript: z.array(z.object({ role: z.enum(["assistant", "technician"]), text: z.string().max(4000) })).max(60).optional() });
/** Fixed rules and the company's own prices. No AI here. */
export function priceJob(c: Pick<CompanyInfo, "hour" | "travel" | "items">, r: Omit<JobReport, "createdAt">, subject: string): JobDoc[] {
  if (r.outcome === "not_finished") return [];
  const base = { status: "pending" as const, decidedAt: null }, absent = r.outcome === "client_absent";
  const lines = [{ label: absent ? "Déplacement, client absent" : "Déplacement", detail: "Votre forfait", amount: c.travel }];
  if (!absent) {
    const h = billedHours(r.minutes ?? 0);
    lines.push({ label: "Main-d'œuvre", detail: `${duration(r.minutes ?? 0)} sur place, ${duration(h * 60)} à ${euros(c.hour)} l'heure`, amount: cents(h * c.hour) });
    for (const { ref, qty } of r.items) { const i = c.items.find((x) => x.ref === ref)!; lines.push({ label: qty > 1 ? `${i.label} × ${qty}` : i.label, detail: "Votre liste de prix", amount: cents(i.price * qty) }); }
  }
  const docs: JobDoc[] = [{ ...base, key: "facture", lines, totalHT: cents(lines.reduce((t, l) => t + l.amount, 0)),
    checks: r.unlisted ? [{ level: "orange", text: `Cité par le technicien, absent de votre liste de prix et non facturé : ${r.unlisted}` }] : [{ level: "green", text: "Calculé avec vos tarifs" }] }];
  if (r.outcome === "replace") docs.push({ ...base, key: "devis", totalHT: null, checks: [{ level: "red", text: "Prix à saisir par le bureau" }], lines: [{ label: `Remplacement : ${subject}`, detail: "Fourniture et pose", amount: 0 }] });
  return docs;
}
export async function saveJobReport(id: string, json: unknown) {
  const b = JobReportBody.parse(json), { company, job, client, tech } = await loadJob(id);
  if (job.docs.some((d) => d.status === "approved")) throw new ReportError(409, "Un document de cette visite est déjà validé");
  const idle = b.outcome === "client_absent" || b.outcome === "not_finished";
  if (!idle && !b.minutes) throw new ReportError(422, "Le temps sur place manque");
  const unknown = b.items.find((i) => !company.items.some((x) => x.ref === i.ref));
  if (unknown) throw new ReportError(422, `Absent de la liste de prix : ${unknown.ref}`);
  const report: JobReport = { ...b, ...(idle && { minutes: null, items: [] }), createdAt: new Date().toISOString() };
  const next: JobRow = { ...job, report, docs: priceJob(company, report, job.subject) };
  if (!(await swap(job, next))) throw new ReportError(409, "Cette visite vient de changer. Réessayez");
  after(() => mailCompanyOffice(company, next, client, tech?.name ?? "Technicien"));
  return next;
}
export const Decision = z.object({ visit: z.string(), key: z.enum(["facture", "devis"]), decision: z.enum(["approved", "rejected"]), totalHT: z.number().positive().max(1_000_000).transform(cents).nullish() });
export async function decide(id: string, json: unknown) {
  const b = Decision.parse(json), { company, job, client } = await loadJob(jobId(id, b.visit)), doc = job.docs.find((d) => d.key === b.key);
  if (!doc) throw new ReportError(404, "Document introuvable");
  if (doc.status !== "pending") throw new ReportError(409, "Une décision est déjà prise sur ce document");
  const total = b.key === "devis" ? b.totalHT ?? doc.totalHT : doc.totalHT;
  if (b.decision === "approved" && total === null) throw new ReportError(422, "Saisissez le prix du devis");
  const decided: JobDoc = { ...doc, status: b.decision, decidedAt: new Date().toISOString(), totalHT: total, ...(b.key === "devis" && total !== null && { lines: [{ ...doc.lines[0], amount: total }], checks: [{ level: "green", text: "Prix saisi par le bureau" }] }) };
  if (!(await swap(job, { ...job, docs: job.docs.map((d) => d.key === b.key ? decided : d) }))) throw new ReportError(409, "Cette visite vient de changer. Rechargez la page");
  if (b.decision === "approved") after(() => mailCompanyClient(company, job, decided, client));
  return { status: decided.status };
}

/* ---------- Reminders: the office after a day, the direction after two, until someone decides ---------- */
export function waitingIn(jobs: JobRow[], now: number, ageMatters: boolean) {
  const docs = jobs.flatMap((job) => job.docs.map((doc) => ({ job, doc, draft: { status: doc.status, createdAt: job.report?.createdAt ?? job.createdAt, checks: [] as Check[] } as Draft })));
  const today = new Date(now).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  return { ...dueReminders(docs, DEFAULTS, now, ageMatters), late: jobs.filter((j) => !j.report && j.date < today) };
}
export async function remindCompany(id: string, asked: boolean) {
  const s = await load(id), w = waitingIn(s.jobs, Date.now(), !asked), quiet = asked ? 60_000 : 12 * 3_600_000;
  const who = (j: JobRow) => s.clients.find((c) => c.ref === j.clientRef)?.name ?? j.clientRef;
  const line = (d: (typeof w.bureau)[number]) => `${d.doc.key === "facture" ? "Facture" : "Devis"} ${d.doc.totalHT === null ? "à chiffrer" : `${euros(d.doc.totalHT)} HT`}, ${who(d.job)}`;
  const office = [...w.bureau.map(line), ...w.late.map((j) => `Compte rendu manquant : ${who(j)}, ${j.subject}`)], ceo = w.direction.map(line);
  return { waiting: office.length + ceo.length, office: office.length > 0 && await mailCompanyReminder(s.company, "bureau", office, quiet) ? office.length : 0, direction: ceo.length > 0 && await mailCompanyReminder(s.company, "direction", ceo, quiet) ? ceo.length : 0 };
}
/** Every weekday morning. One company's problem never stops the others. */
export async function remindCompanies(): Promise<number> {
  let sent = 0;
  for (const c of await companies()) try { const r = await remindCompany(c.id, false); sent += Number(r.office > 0) + Number(r.direction > 0); } catch (e) { console.error("Company reminder failed", (e as Error).message); }
  return sent;
}

/* ---------- Pages opened by a link ---------- */
export async function reportPage(id: string) {
  const { company, job, client, tech } = await loadJob(id);
  return { company: company.name, client: client.name, address: client.address, phone: client.phone, tech: tech?.name ?? "", items: company.items, job: jobOf(bare(job)) };
}
/** Counts the AI readings of one visit, so that a shared link cannot be used without end. */
export async function countReading(id: string): Promise<Item[]> {
  const { company, job } = await loadJob(id);
  if (job.reads >= 60) throw new ReportError(429, "L'assistant a déjà beaucoup lu pour cette visite : remplissez les champs à la main");
  await swap(job, { ...job, reads: job.reads + 1 });
  return company.items;
}
/** One turn of the spoken report of a company's technician. The questions are fixed; the AI only reads the answers, and the company's own price list is the only one it knows. */
export async function converseJob(id: string, messages: Message[]): Promise<ConversationReply> {
  const { company, job, client } = await loadJob(id);
  if (!messages.length) return { reply: `Bonjour, ici l'assistant de ${company.name}. Ta visite chez ${client.name} est terminée ?`, done: false, report: null };
  const before = messages.at(-2)?.text ?? "", sure = before.startsWith("Bilan") && agrees.test(messages.at(-1)!.text), heard = sure ? messages.slice(0, -2) : messages;
  const items = await countReading(id), asked = (q: string) => messages.some((m) => m.role === "assistant" && m.text === q);
  const read = () => readDictation(heard.map((m) => `${m.role === "assistant" ? "Assistant" : "Technicien"} : ${m.text}`).join("\n").slice(-6000), job.subject, items);
  let last: { reply: string; report: ReportFacts } | null = null;
  for (let attempt = 0; attempt < (sure ? 3 : 1); attempt++) {
    const r = await read();
    if (!r) throw new ReportError(502, "L'assistant ne répond pas. Réessayez, ou remplissez à la main");
    const ask = (reply: string) => ({ reply, done: false, report: null });
    if (!r.outcome) { if (sure) continue; return ask(asked(QUESTIONS.outcome) ? QUESTIONS.again : QUESTIONS.outcome); }
    const idle = r.outcome === "client_absent" || r.outcome === "not_finished";
    if (!idle && !r.minutes) { if (sure) continue; return ask(QUESTIONS.minutes); }
    if (!idle && !r.items.length && !r.unlisted && !asked(QUESTIONS.items)) { if (sure) continue; return ask(QUESTIONS.items); }
    const report: ReportFacts = { outcome: r.outcome, minutes: idle ? null : r.minutes, parts: idle ? [] : r.items.map((i) => ({ ...i, certain: true })), observations: idle ? null : r.unlisted, summary: heard.filter((m) => m.role === "technician").map((m) => m.text).join(" ").slice(0, 600) };
    const reply = [`Bilan — ${OUTCOME[report.outcome]}.`, report.minutes !== null && `Durée — ${report.minutes} min`, ...report.parts.map((p) => `${items.find((i) => i.ref === p.ref)!.label} × ${p.qty}`), report.observations && `Hors liste — ${report.observations}`, "Tu confirmes ce compte rendu ?"].filter(Boolean).join("\n");
    if (sure && reply === before) return { reply: "Merci, c'est noté.", done: true, report };
    last = { reply, report };
  }
  return last ? { ...last, done: false } : { reply: QUESTIONS.again, done: false, report: null };
}
const QUESTIONS = { outcome: "Quel est le résultat : réparé, pièce manquante, ou appareil à remplacer ?", minutes: "Combien de temps es-tu resté sur place ?", items: "As-tu posé une pièce ou une fourniture ?", again: "Je n'ai pas bien compris. C'est réparé, ou il reste quelque chose à faire ?" };
/** What the technician confirmed on the phone becomes the report of the visit. */
export const saveTalk = (id: string, f: ReportFacts, transcript: Message[]) => saveJobReport(id, { outcome: f.outcome, minutes: f.minutes, items: f.parts.map(({ ref, qty }) => ({ ref, qty })), unlisted: f.observations, text: f.summary, transcript });
const splitDoc = (id: string) => { const [job, key] = id.split("#"); return { job, key }; };
export async function clientDocument(id: string) {
  const { job: jid, key } = splitDoc(id), { company, job, client } = await loadJob(jid), doc = job.docs.find((d) => d.key === key && d.status === "approved");
  return doc ? { company: company.name, client: client.name, date: job.date, subject: job.subject, doc } : null;
}
export async function answerJobQuote(id: string, answer: "accepted" | "declined") {
  const { job: jid, key } = splitDoc(id), { job } = await loadJob(jid), doc = job.docs.find((d) => d.key === key);
  if (key !== "devis" || doc?.status !== "approved") throw new ReportError(404, "Ce devis n'est pas disponible");
  if (doc.clientAnswer || !(await swap(job, { ...job, docs: job.docs.map((d) => d.key === key ? { ...d, clientAnswer: answer, clientAnswerAt: new Date().toISOString() } : d) }))) throw new ReportError(409, "Vous avez déjà répondu à ce devis");
}

/* ---------- The same things for the company's other software ---------- */
export async function companyVisits(id: string) {
  return view(await load(id)).map((j) => ({ id: j.ref, date: j.date, slot: j.slot, subject: j.subject, client: { id: j.clientRef, name: j.client }, technician: { id: j.techRef, name: j.tech }, ...j.advice, reported: j.report !== null, reportLink: j.reportLink }));
}
export async function companyDocuments(id: string, status: string) {
  return view(await load(id)).flatMap((j) => j.docs.filter((d) => d.status === status).map((d) => ({ id: `${j.ref}-${d.key}`, kind: d.key === "facture" ? "invoice" as const : "quote" as const, visitId: j.ref, client: { id: j.clientRef, name: j.client }, lines: d.lines, totalHT: d.totalHT, status: d.status, decidedAt: d.decidedAt, clientAnswer: d.clientAnswer ?? null })));
}
const CheckBody = z.object({ client: z.string(), subject: z.string().trim().min(1).max(120), date: z.iso.date() });
export async function checkForCompany(id: string, json: unknown) {
  const b = CheckBody.parse(json), s = await load(id), client = s.clients.find((c) => c.ref === b.client);
  return { client: { id: b.client, name: client?.name ?? null }, date: b.date, ...(client ? advice(s.jobs, { clientRef: b.client, subject: b.subject, date: b.date }) : { needed: "unknown", reason: "Client inconnu", proof: [] }) };
}
export async function reportByApi(id: string, json: unknown) {
  const { visitId } = z.object({ visitId: Ref }).parse(json), job = await saveJobReport(jobId(id, visitId), json);
  return { visitId, report: job.report, documents: job.docs };
}
