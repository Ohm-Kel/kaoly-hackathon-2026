/** Signed session cookie. Server-side only. A device signs in once with its company's password and stays signed in: technicians never type it again. */
import { createHmac, timingSafeEqual } from "node:crypto";
import { ROLES, type Session } from "./roles";
export const COOKIE = "pp-session";
export const LASTS = 90 * 24 * 3600; // seconds, counted again each time someone enters
const DEVICE = "pp-brevane";
/** Shown on the sign-in page, as the event asks, unless a private one is set. */
export const DEMO_PASSWORD = "brevane-2026";
const privatePassword = () => process.env.BREVANE_PASSWORD?.trim() || null;
export const brevanePassword = () => privatePassword() ?? DEMO_PASSWORD;
export const shownPassword = () => privatePassword() ? null : DEMO_PASSWORD;

export class AccessError extends Error { constructor(public status: 401 | 403, message: string) { super(message); } }
function sign(text: string, use = "session") {
  const secret = process.env.SESSION_SECRET?.trim() || process.env.SUPABASE_SECRET_KEY?.trim() || (process.env.VERCEL ? "" : "development only");
  if (!secret) throw new Error("No session secret");
  return createHmac("sha256", secret).update(`${use}:${text}`).digest("base64url");
}
export function seal(session: Session): string {
  const body = Buffer.from(JSON.stringify({ ...session, until: Date.now() + LASTS * 1000 })).toString("base64url");
  return `${body}.${sign(body)}`;
}
export function unseal(value: string | undefined): Session | null {
  const [body, mark] = (value ?? "").split(".");
  if (!body || !mark) return null;
  const a = Buffer.from(mark), b = Buffer.from(sign(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const { until, ...session } = JSON.parse(Buffer.from(body, "base64url").toString()) as Session & { until: number };
    return until > Date.now() && Object.hasOwn(ROLES, session.role) ? session : null;
  } catch { return null; }
}
/** Each technician's own five digits, always the same for the same person. In the demonstration any five digits open the door, and the screen says so; TECHNICIAN_CODES=strict asks for the right ones. */
export const technicianCode = (id: string) => String(10_000 + parseInt(createHmac("sha256", sign(id, "technician")).digest("hex").slice(0, 12), 16) % 90_000);
export const strictCodes = () => process.env.TECHNICIAN_CODES?.trim() === "strict";
export const codeOpens = (id: string, code: string) => /^\d{5}$/.test(code) && (!strictCodes() || timingSafeEqual(Buffer.from(code), Buffer.from(technicianCode(id))));
/** The address a customer receives: it opens one document and nothing else. */
const token = (use: string, id: string) => `${Buffer.from(id).toString("base64url")}.${sign(id, use)}`;
export const clientToken = (id: string) => token("client", id);
export const readClientToken = (value: string) => readToken("client", value);
/** The address a technician of another company receives: it opens the report of one visit. */
export const reportToken = (id: string) => token("report", id);
export const readReportToken = (value: string) => readToken("report", value);
function readToken(use: string, token: string): string | null {
  const [body, mark] = token.split(".");
  if (!body || !mark) return null;
  const id = Buffer.from(body, "base64url").toString(), a = Buffer.from(mark), b = Buffer.from(sign(id, use));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}
export const sessionCookie = (value: string, age = LASTS) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${process.env.VERCEL ? "; Secure" : ""}`;
const cookie = (req: Request, name: string) => req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
/** This device has given Brévane's password. Changing the password signs every device out. */
export const deviceCookie = (out = false) => { const until = Date.now() + LASTS * 1000; return `${DEVICE}=${out ? "" : `${until}.${sign(`${until}:${brevanePassword()}`, "device")}`}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${out ? 0 : LASTS}${process.env.VERCEL ? "; Secure" : ""}`; };
export function knowsBrevane(req: Request): boolean {
  const [until, mark] = (cookie(req, DEVICE) ?? "").split(".");
  if (!mark || !(Number(until) > Date.now())) return false;
  const a = Buffer.from(mark), b = Buffer.from(sign(`${until}:${brevanePassword()}`, "device"));
  return a.length === b.length && timingSafeEqual(a, b);
}
/** Who is asking. Brévane's posts only count on a device that has signed in to Brévane. */
export function sessionOf(req: Request): Session | null {
  const s = unseal(cookie(req, COOKIE));
  return s && (s.role === "entreprise" || knowsBrevane(req)) ? s : null;
}

/** A technician only reaches the visits planned for them. */
export function guardVisit(req: Request, visit: { technician: { id: string } } | null) {
  const s = sessionOf(req);
  if (s?.role === "technicien" && visit && visit.technician.id !== s.technicianId) throw new AccessError(403, "Cette visite est confiée à un autre technicien");
}
