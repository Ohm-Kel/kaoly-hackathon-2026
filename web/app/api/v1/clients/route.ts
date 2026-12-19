import { handle } from "@/lib/api";
import { FILE_CLIENTS, requireKey } from "@/lib/connect";
import { addClients, addedClients } from "@/lib/db/added";
import { saveClients, space } from "@/lib/org";
export const dynamic = "force-dynamic";
/** The customers this key can see. */
export const GET = (req: Request) => handle(async () => {
  const company = await requireKey(req);
  const clients = company ? (await space(company)).clients : [...(await addedClients()), ...FILE_CLIENTS];
  return Response.json({ total: clients.length, clients: clients.map((c) => ({ id: c.ref, name: c.name, site: c.site })) });
});
/** One customer or { clients: [...] }. A known id is updated, a known name is returned in `duplicates`. */
export const POST = (req: Request) => handle(async () => {
  const company = await requireKey(req), json = await req.json();
  const done = company ? await saveClients(company, json) : await addClients(json);
  return Response.json(done, { status: done.created.length ? 201 : 200 });
});
