import { z } from "zod";
import { handle } from "@/lib/api";
import { plain } from "@/lib/clients";
import { FILE_CLIENTS } from "@/lib/connect";
import { addClients, addedClients, addVisit } from "@/lib/db/added";
import { getVisits, MACHINES, TECHNICIANS } from "@/lib/db/visits";
export const dynamic = "force-dynamic";
/** Brévane's customers: the company files, and those added here. ?q= searches the files. */
export const GET = (req: Request) => handle(async () => {
  const words = plain(new URL(req.url).searchParams.get("q") ?? "").split(" ").filter(Boolean);
  const found = words.length ? FILE_CLIENTS.filter((c) => words.every((w) => plain(`${c.name} ${c.ref}`).includes(w))) : [];
  const count = (site: string) => FILE_CLIENTS.filter((c) => c.site === site).length;
  return Response.json({ files: { Paris: count("Paris"), Lyon: count("Lyon") }, total: found.length, found: found.slice(0, 12), added: await addedClients(), visits: (await getVisits()).filter((v) => v.id.startsWith("NOUV-")), technicians: TECHNICIANS, machines: MACHINES });
});
const Act = z.object({ do: z.enum(["clients", "visit"]), with: z.unknown() });
export const POST = (req: Request) => handle(async () => {
  const { do: act, with: body } = Act.parse(await req.json());
  return Response.json(act === "clients" ? await addClients(body) : { visit: await addVisit(body) }, { status: 201 });
});
