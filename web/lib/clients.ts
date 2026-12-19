/** Customers, whether typed in, dropped as a file or sent by another system. Shared by Brévane and the other companies. */
import { z } from "zod";
import type { Client } from "./types";
export const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
export const Ref = z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/, "lettres, chiffres, point et tiret seulement, 40 au maximum");
export const Email = z.union([z.literal("").transform(() => null), z.null(), z.email("adresse e-mail incorrecte").max(120)]).optional().transform((v) => v ?? null);
const One = z.object({ id: Ref.nullish(), name: z.string().trim().min(1, "le nom du client manque").max(120), email: Email, phone: text(30), address: text(200), site: text(40), plan: z.enum(["Essentiel", "Confort", "Premium"]).nullish().transform((v) => v ?? null), force: z.boolean().optional() });
export type NewClient = z.infer<typeof One>;
/** One customer, or { clients: [...] } with up to 100. */
export const ClientsBody = z.union([z.object({ clients: z.array(One).min(1).max(100) }), One]).transform((b) => "clients" in b ? b.clients : [b]);
export const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const newRef = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

export interface Sorted { save: Client[]; created: string[]; updated: string[]; duplicates: { name: string; existing: string }[] }
/** A known code updates the customer. A known name is reported instead of creating the same customer twice, unless forced. */
export function sortClients(input: NewClient[], known: { ref: string; name: string; createdAt?: string }[], site: (wanted: string | null) => string, prefix: string): Sorted {
  const refs = new Map(known.map((c) => [c.ref, c])), names = new Map(known.map((c) => [plain(c.name), c.ref]));
  const out: Sorted = { save: [], created: [], updated: [], duplicates: [] }, now = new Date().toISOString();
  for (const { id, force, ...c } of input) {
    const before = id ? refs.get(id) : undefined, twin = names.get(plain(c.name));
    if (!before && twin && !force) { out.duplicates.push({ name: c.name, existing: twin }); continue; }
    const row: Client = { ...c, ref: id ?? newRef(prefix), site: site(c.site), createdAt: before?.createdAt ?? now };
    (before ? out.updated : out.created).push(row.ref);
    refs.set(row.ref, row); names.set(plain(row.name), row.ref);
    const at = out.save.findIndex((x) => x.ref === row.ref);
    if (at >= 0) out.save[at] = row; else out.save.push(row);
  }
  return out;
}
