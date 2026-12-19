import { z } from "zod";
import { handle } from "@/lib/api";
import { checkVisit } from "@/lib/connect";
const text = (n: number) => z.string().trim().max(n).nullable();
const Body = z.object({ rows: z.array(z.object({ id: text(60), client: z.string().trim().max(60), part: text(60), type: text(60), date: z.iso.date().nullable() })).min(1).max(500) });
/** Checks every line of an imported schedule against the company history. Nothing is stored. */
export const POST = (req: Request) => handle(async () => {
  const results = Body.parse(await req.json()).rows.map((r) => ({ id: r.id, ...checkVisit(r) }));
  const count = (n: string) => results.filter((r) => r.needed === n).length;
  return Response.json({ total: results.length, toCheck: count("to_check"), needed: count("needed"), unknown: count("unknown"), results });
});
