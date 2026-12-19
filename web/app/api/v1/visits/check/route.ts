import { z } from "zod";
import { handle } from "@/lib/api";
import { checkVisit, requireKey } from "@/lib/connect";
const Body = z.object({ client: z.string().min(1).max(40), part: z.string().max(40).nullish(), type: z.string().max(40).nullish(), date: z.iso.date().nullish() });
/** Another system asks before sending someone: is this visit still needed? */
export const POST = (req: Request) => handle(async () => { await requireKey(req); return Response.json(checkVisit(Body.parse(await req.json()))); });
