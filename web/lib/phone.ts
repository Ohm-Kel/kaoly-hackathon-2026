/** Real phone calls through Twilio. Server-side only. The only number ever called is DEMO_PHONE_NUMBER. */
import { createHmac, timingSafeEqual } from "node:crypto";
import { get, put } from "./db/store";
import type { PhoneCall } from "./types";

const env = (name: string) => process.env[name]?.trim() || null;
export function phoneConfig() {
  const sid = env("TWILIO_ACCOUNT_SID"), token = env("TWILIO_AUTH_TOKEN"), from = env("TWILIO_FROM_NUMBER"), to = env("DEMO_PHONE_NUMBER"), code = env("DEMO_CALL_CODE");
  return sid && token && from && to && code ? { sid, token, from, to, code } : null;
}
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
/** During the event, technicians are called without typing a code, until this moment. Afterwards the code is asked again. */
export const phoneOpen = () => phoneConfig() !== null && Date.now() < Date.parse(env("DEMO_PHONE_OPEN_UNTIL") ?? "");
export const codeMatches = (given: string, code: string) => same(given.trim(), code);

/** The public address Twilio calls back. On Vercel it never comes from the request. */
export const origin = (req: Request) => env("VERCEL_PROJECT_PRODUCTION_URL") ? `https://${env("VERCEL_PROJECT_PRODUCTION_URL")}` : new URL(req.url).origin;

/** A secret only the operator receives, inside the address we give it. Never sent to a browser. */
const callKey = (id: string, token: string) => createHmac("sha256", token).update(`call:${id}`).digest("hex");
const address = (base: string, route: "voice" | "status", id: string, more = "") =>
  `${base}/api/calls/${route}?call=${encodeURIComponent(id)}&key=${callKey(id, phoneConfig()!.token)}${more}`;

/**
 * Checks that a webhook really comes from Twilio, and returns its form fields. Trial accounts go through a
 * Twilio proxy that signs its own address instead of ours, so the secret key in our address is also accepted.
 */
export async function fromTwilio(req: Request): Promise<Record<string, string> | null> {
  const config = phoneConfig();
  if (!config) return null;
  const fields = Object.fromEntries([...(await req.formData())].map(([k, v]) => [k, String(v)]));
  const { pathname, search, searchParams } = new URL(req.url);
  if (same(searchParams.get("key") ?? "", callKey(searchParams.get("call") ?? "", config.token))) return fields;
  const signed = origin(req) + pathname + search + Object.keys(fields).sort().map((k) => k + fields[k]).join("");
  return same(req.headers.get("x-twilio-signature") ?? "", createHmac("sha1", config.token).update(signed).digest("base64")) ? fields : null;
}

export async function getCall(id: string): Promise<PhoneCall | null> {
  const row = id.startsWith("CALL-") ? await get("follow_ups", id) : null;
  return row && "kind" in row && row.kind === "call" ? row : null;
}
export const putCall = (call: PhoneCall) => put("follow_ups", call);

const xml = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** What is read aloud: no quotation of the technician's own sentence, no typographic signs. */
export const spoken = (text: string) => text.replace(/^« [\s\S]* » — (?=Tu as la référence)/, "").replace(/\s*—\s*/g, " : ").replace(/ × /g, ", quantité ").replace(/[«»]/g, "").replace(/\n/g, ". ").replace(/(\d) min\b/g, "$1 minutes").replace(/\s+\./g, ".").replace(/([.?!])\.+/g, "$1").replace(/ {2,}/g, " ").trim();
const say = (text: string) => `<Say language="fr-FR" voice="Polly.Lea-Neural">${xml(spoken(text))}</Say>`;
const reply = (body: string) => new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`, { headers: { "content-type": "text/xml; charset=utf-8" } });
export const hangUp = (text: string) => reply(`${say(text)}<Hangup/>`);
/** Speaks, then listens. Silence also comes back to us, so the call never hangs without an answer. */
export const listenAfter = (text: string, id: string, base: string) => reply(
  `<Gather input="speech" language="fr-FR" speechTimeout="auto" timeout="7" actionOnEmptyResult="true" method="POST" action="${xml(address(base, "voice", id))}">${say(text)}</Gather>`);

/** Keeps the caller on the line while a slow answer is being prepared. */
export const oneMoment = (id: string, base: string, text: string) =>
  reply(`${text ? say(text) : '<Pause length="1"/>'}<Redirect method="POST">${xml(address(base, "voice", id, "&wait=1"))}</Redirect>`);
export const resume = (body: string) => new Response(body, { headers: { "content-type": "text/xml; charset=utf-8" } });

export async function dial(call: PhoneCall, base: string): Promise<string | null> {
  const { sid, token, from, to } = phoneConfig()!;
  // Trial accounts refuse any other option (Method, Timeout, TimeLimit) with "code 0".
  const form = new URLSearchParams({ To: to, From: from, Url: address(base, "voice", call.id), StatusCallback: address(base, "status", call.id) });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
    method: "POST", body: form, signal: AbortSignal.timeout(12000), cache: "no-store",
    headers: { authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}` },
  });
  if (res.ok) return null;
  const { code } = (await res.json().catch(() => ({}))) as { code?: number };
  console.error("Twilio refused the call", res.status, code); // the number and the keys are never logged
  return `L'opérateur a refusé l'appel (code ${code ?? res.status})`;
}
