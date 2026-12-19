/** What Brévane adds here: new customers and their visits. The visits then follow the same path as the planned ones. */
import { z } from "zod";
import { ClientsBody, newRef, Ref, sortClients, text } from "../clients";
import { FILE_CLIENTS } from "../connect";
import type { AddedVisit, Branch, Client, ClientRow, Visit } from "../types";
import { ReportError } from "./reports";
import { list, putAll } from "./store";
import { SNAPSHOT_DATE, TECHNICIANS } from "./visits";
const LIMIT = 200;
export async function addedClients(): Promise<Client[]> {
  return (await list("follow_ups")).filter((r): r is ClientRow => "kind" in r && r.kind === "client").map(({ id: _, visitId: __, kind: ___, ...c }) => c).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function addClients(json: unknown) {
  const input = ClientsBody.parse(json), added = await addedClients();
  for (const c of input) {
    if (c.site && !["Paris", "Lyon"].includes(c.site)) throw new ReportError(400, "L'agence est Paris ou Lyon");
    if (c.id && FILE_CLIENTS.some((f) => f.ref === c.id)) throw new ReportError(409, `Le client ${c.id} est déjà dans les fichiers de Brévane`);
  }
  const { save, ...done } = sortClients(input, [...FILE_CLIENTS, ...added], (s) => s ?? "Paris", "NOUV");
  if (added.length + done.created.length > LIMIT) throw new ReportError(409, `${LIMIT} nouveaux clients au maximum dans la démonstration`);
  await putAll(save.map((c) => ({ ...c, id: `CLIENT-${c.ref}`, visitId: "", kind: "client" as const })));
  return done;
}
const VisitBody = z.object({ id: Ref.nullish(), client: z.string(), technician: z.string(), date: z.iso.date(), slot: z.enum(["08:00-10:00", "10:00-12:00", "13:30-15:30", "15:30-17:30"], "créneau inconnu"),
  type: z.enum(["depannage", "preventive", "installation", "visite_devis"]).default("depannage"), machine: text(80), brand: text(60), problem: text(400) });
export async function addVisit(json: unknown): Promise<Visit> {
  const b = VisitBody.parse(json), client = (await addedClients()).find((c) => c.ref === b.client);
  if (!client) throw new ReportError(404, FILE_CLIENTS.some((c) => c.ref === b.client) ? "Les visites des clients existants viennent du planning de Brévane" : "Client inconnu : ajoutez-le d'abord");
  const technician = TECHNICIANS.find((t) => t.id === b.technician);
  if (!technician) throw new ReportError(404, "Technicien inconnu");
  if (technician.branch !== client.site) throw new ReportError(422, `${technician.name} travaille à ${technician.branch}, ce client dépend de ${client.site}`);
  if (b.date < SNAPSHOT_DATE || b.date > "2026-12-05") throw new ReportError(422, "Le planning de démonstration va du 1er au 5 décembre 2026");
  if ((await list("follow_ups")).filter((r) => "kind" in r && r.kind === "visit").length >= LIMIT) throw new ReportError(409, `${LIMIT} visites ajoutées au maximum`);
  const id = b.id ? `NOUV-${b.id.replace(/^NOUV-/, "")}` : newRef("NOUV");
  const visit: Visit = { id, date: b.date, slot: b.slot, branch: client.site as Branch, status: "scheduled", type: b.type, priority: "P2", customer: { id: client.ref, name: client.name, address: client.address },
    equipment: b.machine ? { id: `EQ-${id}`, type: b.machine, brand: b.brand ?? "marque à préciser", model: null, location: null } : null, technician: { id: technician.id, name: technician.name },
    contract: client.plan ? { id: `CT-${client.ref}`, plan: client.plan } : null, problem: b.problem, expectedPart: null, originId: null, dispatchNote: null };
  const row: AddedVisit = { id: `AJOUT-${id}`, visitId: id, kind: "visit", visit };
  if (!(await putAll([row], true)).length) throw new ReportError(409, `La visite ${id} existe déjà`);
  return visit;
}
