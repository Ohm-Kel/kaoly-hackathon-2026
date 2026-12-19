import { z } from "zod";
import { handle } from "@/lib/api";
import { addedClients } from "@/lib/db/added";
import { checkForCompany } from "@/lib/org";
import { checkVisit, requireKey } from "@/lib/connect";
const Body = z.object({ client: z.string().min(1).max(40), part: z.string().max(40).nullish(), type: z.string().max(40).nullish(), date: z.iso.date().nullish() });
/** Another system asks before sending someone: is this visit still needed? */
export const POST = (req: Request) => handle(async () => { 
  const company = await requireKey(req), json = await req.json();
  if (company) return Response.json(await checkForCompany(company, json));
  const body = Body.parse(json);
  return Response.json(checkVisit(body, (await addedClients()).find((c) => c.ref === body.client))); });
