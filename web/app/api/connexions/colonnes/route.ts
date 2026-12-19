import { z } from "zod";
import { fail, handle } from "@/lib/api";
import { guessColumns } from "@/lib/connect";
const Body = z.object({ headers: z.array(z.string().min(1).max(80)).min(1).max(40), rows: z.array(z.array(z.string().max(120)).max(40)).max(3) });
/** The AI proposes which column is which. A person confirms before anything is checked. */
export const POST = (req: Request) => handle(async () => {
  const { headers, rows } = Body.parse(await req.json());
  if (new Set(headers).size !== headers.length) return fail("Deux colonnes portent le même nom", 422);
  const mapping = await guessColumns(headers, rows);
  return mapping ? Response.json({ mapping }) : fail("L'assistant n'a pas pu reconnaître les colonnes : choisissez-les vous-même", 502);
});
