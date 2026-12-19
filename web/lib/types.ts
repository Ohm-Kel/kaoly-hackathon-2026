/**
 * Shared data contract between the intelligence layer (Semanu) and the app (Ernest).
 * Do not change it without telling the other person.
 */
export type Branch = "Paris" | "Lyon";
export type Plan = "Essentiel" | "Confort" | "Premium";
export type VisitType = "depannage" | "revisite" | "preventive" | "controle_etancheite" | "installation" | "visite_devis";
export type VisitStatus =
  | "scheduled" | "needs_review" | "ready" | "in_progress" | "awaiting_part"
  | "awaiting_report" | "report_submitted" | "completed" | "cancelled";

/** Facts about a planned visit, straight from the company records. */
export interface Visit {
  id: string;
  date: string; // YYYY-MM-DD
  slot: string; // "08:00-10:00"
  branch: Branch;
  status: VisitStatus;
  type: VisitType;
  priority: "P1" | "P2" | "P3";
  customer: { id: string; name: string; address: string | null };
  equipment: { id: string; type: string; brand: string; model: string | null; location: string | null } | null;
  technician: { id: string; name: string };
  contract: { id: string; plan: Plan } | null;
  problem: string | null;
  expectedPart: string | null;
  originId: string | null;
  dispatchNote: string | null;
}

/** Intelligence added by the preflight. Every claim cites its source record ids. */
export interface Preflight {
  necessity: { status: "needed" | "to_check"; reason: string; evidence: string[] };
  parts: { ref: string; label: string; reason: string; stock: { place: string; qty: number }[] }[];
  concerns: { text: string; sourceId: string; date: string }[];
}
export interface HistoryItem { sourceId: string; date: string; result: string | null; note: string | null }
export interface InterventionPacket extends Visit { history: HistoryItem[]; preflight: Preflight }

export type Outcome = "repaired" | "part_needed" | "replace" | "not_finished" | "client_absent" | "unresolved";
/** qty is a count, except refrigerant (FLUID-*), which is in kg and can be fractional. */
export interface ReportPart { ref: string; qty: number; certain: boolean }
export interface ReportFacts {
  outcome: Outcome;
  minutes: number | null;
  parts: ReportPart[];
  observations: string | null;
  summary: string | null;
}
export interface Message { role: "assistant" | "technician"; text: string }
export interface ConversationReply { reply: string; done: boolean; report: ReportFacts | null }

export interface Report extends ReportFacts {
  id: string; visitId: string; source: "voice" | "form"; transcript: Message[]; createdAt: string;
}

export type Level = "green" | "orange" | "red";
export interface DraftLine { label: string; detail: string; amount: number }
export interface Check { level: Level; text: string }
export interface Draft {
  id: string; visitId: string; reportId: string;
  kind: "invoice" | "quote";
  lines: DraftLine[];
  totalHT: number | null; // null = a person must enter the price
  checks: Check[];
  level: Level;
  status: "pending" | "approved" | "rejected";
  decidedBy: string | null; decidedAt: string | null; createdAt: string;
  clientAnswer?: "accepted" | "declined"; clientAnswerAt?: string; // the customer's reply to an approved quote
}
export interface Approval {
  id: string; targetId: string; target: "draft" | "recommendation";
  decision: "approved" | "rejected"; role: string; note: string | null; createdAt: string;
}
/** retry: the assistant already called and got no report. dueAt: when the first call is due, by the company's rules. */
export interface FollowUp { retry: boolean; dueAt: string; visitId: string; technicianId: string; customer: string; end: string; arrivedAt: string | null; usual: number | null }
/** The dispatcher gave this visit to someone else. */
export interface Assignment { id: string; visitId: string; kind: "assign"; technician: { id: string; name: string } }
/** The technician said they are on site. The AI calls once the usual time for this kind of visit has passed. */
export interface Arrival { id: string; visitId: string; kind: "arrival"; at: string }
export interface ApiError { error: string }
/** A real phone call asking for a missing report. Kept with the follow-ups. */
export interface PhoneCall {
  id: string; visitId: string; kind: "call"; startedAt: string;
  state: "calling" | "talking" | "done" | "unanswered" | "failed" | "incomplete";
  messages: Message[]; turns: number; silences: number;
  ready?: string; // an answer that took too long for the operator and is fetched a moment later
}
/** Remembers that the office was told by email, to keep the number of messages low. */
/** When to call, remind and escalate. Chosen by the company. Minutes for calls, hours for approvals. */
export interface Rules { callDelay: number; attempts: number; gap: number; remindAfter: number; escalateAfter: number }
export interface RulesRow extends Rules { id: string; visitId: string; kind: "rules" }
/** Lets another system use our API. The key itself is never stored, only its fingerprint (in the id). */
export interface ApiKey { id: string; visitId: string; kind: "key"; name: string; hint: string; createdAt: string; company?: string }
export interface MailNotice { id: string; visitId: string; kind: "mail"; sentAt: string }

/** A customer typed in here or sent by another system. `plan` is Brévane's maintenance contract. */
export interface Client { ref: string; name: string; email: string | null; phone: string | null; address: string | null; site: string; plan: Plan | null; createdAt: string }
export interface ClientRow extends Client { id: string; visitId: string; kind: "client" }
/** A visit planned here for one of those customers, next to the visits of the company planning. */
export interface AddedVisit { id: string; visitId: string; kind: "visit"; visit: Visit }

/* ---------- Other companies: each has its own workspace ---------- */
export interface Item { ref: string; label: string; price: number }
export interface CompanyInfo { name: string; ceo: string; office: string; sites: string[]; hour: number; travel: number; items: Item[]; createdAt: string }
export interface Company extends CompanyInfo { id: string; visitId: string; kind: "org"; rev: string; salt: string; hash: string; fails: number; lockedUntil: number }
export interface Tech { ref: string; name: string; phone: string | null; site: string; createdAt: string }
export interface TechRow extends Tech { id: string; visitId: string; kind: "org-tech" }
export interface JobReport { outcome: Outcome; minutes: number | null; items: { ref: string; qty: number }[]; unlisted: string | null; text: string | null; transcript?: Message[]; createdAt: string }
export interface JobDoc { key: "facture" | "devis"; lines: DraftLine[]; totalHT: number | null; checks: Check[]; status: Draft["status"]; decidedAt: string | null; clientAnswer?: "accepted" | "declined"; clientAnswerAt?: string }
export interface Job { ref: string; clientRef: string; techRef: string; date: string; slot: string | null; subject: string; problem: string | null; createdAt: string; report: JobReport | null; docs: JobDoc[] }
export interface JobRow extends Job { id: string; visitId: string; kind: "org-job"; rev: string; reads: number }
export type CompanyRow = Company | ClientRow | TechRow | JobRow | ApiKey;
