import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AddedVisit, ApiKey, Approval, Arrival, Assignment, ClientRow, Company, CompanyRow, Draft, MailNotice, PhoneCall, Report, RulesRow, VisitStatus } from "../types";

export interface Tables {
  visit_states: { id: string; visitId: string; status: VisitStatus };
  reports: Report;
  drafts: Draft;
  approvals: Approval;
  follow_ups: { id: string; visitId: string; snoozedUntil: string; missed?: boolean } | PhoneCall | MailNotice | ApiKey | RulesRow | ClientRow | AddedVisit | Arrival | Assignment | CompanyRow; // a postponed reminder, a phone call, an email or an API key
}
type Name = keyof Tables;
export class StoreError extends Error {}

const url = process.env.SUPABASE_URL?.trim(), key = process.env.SUPABASE_SECRET_KEY?.trim();
// Supabase shows the URL with "/rest/v1" at the end; the client needs only the origin.
const client: SupabaseClient | null = url && key ? createClient(new URL(url).origin, key, { auth: { persistSession: false } }) : null;

// Without Supabase, development uses a local file. Production refuses: it would silently lose data.
// Rows of the other companies. Brévane's lists and its "start again" button never touch them.
const OTHERS = "ORG";
const FILE = join(process.cwd(), ".local-db.json");
type Local = Partial<{ [N in Name]: Record<string, Tables[N]> }>;
function local(): Local {
  if (process.env.VERCEL) throw new StoreError("Base de données non configurée");
  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
}

export async function list<N extends Name>(table: N): Promise<Tables[N][]> {
  if (!client) return (Object.values(local()[table] ?? {}) as Tables[N][]).filter((r) => !r.id.startsWith(OTHERS));
  const all = client.from(table).select("data");
  const { data, error } = await (table === "follow_ups" ? all.not("id", "like", `${OTHERS}%`) : all).order("updated_at", { ascending: false });
  if (error) throw new StoreError(`Lecture impossible : ${error.message}`);
  return data.map((r) => r.data as Tables[N]);
}
export async function get<N extends Name>(table: N, id: string): Promise<Tables[N] | null> {
  if (!client) return ((local()[table] as Record<string, Tables[N]> | undefined)?.[id]) ?? null;
  const { data, error } = await client.from(table).select("data").eq("id", id).maybeSingle();
  if (error) throw new StoreError(`Lecture impossible : ${error.message}`);
  return (data?.data as Tables[N]) ?? null;
}
export async function put<N extends Name>(table: N, row: Tables[N]): Promise<void> {
  if (!client) {
    const db = local() as Record<string, Record<string, unknown>>;
    (db[table] ??= {})[row.id] = row;
    return writeFileSync(FILE, JSON.stringify(db, null, 1));
  }
  const visit_id = "visitId" in row ? row.visitId : null;
  const { error } = await client.from(table).upsert({ id: row.id, visit_id, data: row, updated_at: new Date().toISOString() });
  if (error) throw new StoreError(`Enregistrement impossible : ${error.message}`);
}

export async function remove(table: Name, id: string): Promise<void> {
  if (!client) { const db = local(); delete db[table]?.[id]; return writeFileSync(FILE, JSON.stringify(db, null, 1)); }
  const { error } = await client.from(table).delete().eq("id", id);
  if (error) throw new StoreError(`Suppression impossible : ${error.message}`);
}

/** Empties the five tables of this app. The company data is read-only and lives elsewhere. */
export async function clearAll(): Promise<void> {
  if (!client) {
    const kept = Object.fromEntries(Object.entries(local().follow_ups ?? {}).filter(([id]) => id.startsWith(OTHERS)));
    return writeFileSync(FILE, JSON.stringify({ follow_ups: kept }));
  }
  const names: Name[] = ["approvals", "drafts", "reports", "follow_ups", "visit_states"];
  for (const name of names) {
    const { error } = await client.from(name).delete().not("id", "like", `${OTHERS}%`);
    if (error) throw new StoreError(`Remise à zéro impossible : ${error.message}`);
  }
}

/** Everything one company owns, and nothing else. */
export async function listOf(company: string): Promise<CompanyRow[]> {
  if (!client) return Object.values(local().follow_ups ?? {}).filter((r) => r.visitId === company) as CompanyRow[];
  const { data, error } = await client.from("follow_ups").select("data").eq("visit_id", company);
  if (error) throw new StoreError(`Lecture impossible : ${error.message}`);
  return data.map((r) => r.data as CompanyRow);
}
/** The accounts of the other companies, for the morning reminders. */
export async function companies(): Promise<Company[]> {
  if (!client) return Object.values(local().follow_ups ?? {}).filter((r): r is Company => "kind" in r && r.kind === "org");
  const { data, error } = await client.from("follow_ups").select("data").eq("data->>kind", "org").order("id");
  if (error) throw new StoreError(`Lecture impossible : ${error.message}`);
  return data.map((r) => r.data as Company);
}
type FollowRow = Tables["follow_ups"];
/** Saves several rows at once. With `fresh`, an existing row is left alone. Returns the ids really written. */
export async function putAll(rows: FollowRow[], fresh = false): Promise<string[]> {
  if (!rows.length) return [];
  if (!client) {
    const db = local(), all = (db.follow_ups ??= {}), kept = rows.filter((r) => !fresh || !all[r.id]);
    for (const r of kept) all[r.id] = r;
    writeFileSync(FILE, JSON.stringify(db, null, 1));
    return kept.map((r) => r.id);
  }
  const updated_at = new Date().toISOString();
  const { data, error } = await client.from("follow_ups").upsert(rows.map((r) => ({ id: r.id, visit_id: r.visitId, data: r, updated_at })), { onConflict: "id", ignoreDuplicates: fresh }).select("id");
  if (error) throw new StoreError(`Enregistrement impossible : ${error.message}`);
  return data.map((r) => r.id as string);
}
/** Replaces a row only if nobody changed it since it was read. */
export async function swap<R extends { id: string; rev: string }>(before: R, next: R): Promise<boolean> {
  const after = { ...next, rev: crypto.randomUUID() } as unknown as FollowRow;
  if (!client) {
    const db = local(), now = db.follow_ups?.[before.id] as { rev?: string } | undefined;
    if (now?.rev !== before.rev) return false;
    db.follow_ups![before.id] = after;
    writeFileSync(FILE, JSON.stringify(db, null, 1));
    return true;
  }
  const { data, error } = await client.from("follow_ups").update({ data: after, updated_at: new Date().toISOString() }).eq("id", before.id).eq("data->>rev", before.rev).select("id");
  if (error) throw new StoreError(`Enregistrement impossible : ${error.message}`);
  return data.length === 1;
}

/**
 * Replaces a draft only if it is still the one that was read. An office approval that landed in between wins,
 * so a late report can never undo it. Without a previous draft, only a first one is accepted.
 */
export async function replaceDraft(before: Draft | null, next: Draft): Promise<boolean> {
  if (!client) {
    const db = local(), now = db.drafts?.[next.id];
    if (before ? now?.createdAt !== before.createdAt || now.status !== before.status : now) return false;
    (db.drafts ??= {})[next.id] = next;
    writeFileSync(FILE, JSON.stringify(db, null, 1));
    return true;
  }
  const updated_at = new Date().toISOString();
  const { data, error } = before
    ? await client.from("drafts").update({ data: next, updated_at }).eq("id", before.id).eq("data->>status", before.status).eq("data->>createdAt", before.createdAt).select("id")
    : await client.from("drafts").upsert({ id: next.id, visit_id: next.visitId, data: next, updated_at }, { onConflict: "id", ignoreDuplicates: true }).select("id");
  if (error) throw new StoreError(`Enregistrement impossible : ${error.message}`);
  return data.length === 1;
}

/** Records the customer's reply, once, and only on an approved quote. */
export async function answerQuote(before: Draft, after: Draft): Promise<boolean> {
  if (!client) {
    const db = local(), now = db.drafts?.[before.id];
    if (now?.status !== "approved" || now.clientAnswer) return false;
    db.drafts![before.id] = after;
    writeFileSync(FILE, JSON.stringify(db, null, 1));
    return true;
  }
  const { data, error } = await client.from("drafts").update({ data: after, updated_at: new Date().toISOString() })
    .eq("id", before.id).eq("data->>status", "approved").is("data->>clientAnswer", null).select("id");
  if (error) throw new StoreError(`Enregistrement impossible : ${error.message}`);
  return data.length === 1;
}

/**
 * Saves a decision only if this exact draft is still waiting. Two people deciding at the same instant:
 * the database accepts one and the other gets false.
 */
export async function decideDraft(before: Draft, after: Draft): Promise<boolean> {
  if (!client) {
    const db = local(), now = db.drafts?.[before.id];
    if (now?.status !== "pending" || now.createdAt !== before.createdAt) return false;
    db.drafts![before.id] = after;
    writeFileSync(FILE, JSON.stringify(db, null, 1));
    return true;
  }
  const { data, error } = await client.from("drafts").update({ data: after, updated_at: new Date().toISOString() })
    .eq("id", before.id).eq("data->>status", "pending").eq("data->>createdAt", before.createdAt).select("id");
  if (error) throw new StoreError(`Enregistrement impossible : ${error.message}`);
  return data.length === 1;
}
