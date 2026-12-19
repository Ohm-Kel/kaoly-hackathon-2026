import { z } from "zod";
import { handle } from "@/lib/api";
import { logIn } from "@/lib/org";
import { seal, sessionCookie } from "@/lib/session";
const Body = z.object({ name: z.string().max(60), password: z.string().max(100) });
export const POST = (req: Request) => handle(async () => {
  const { name, password } = Body.parse(await req.json()), company = await logIn(name, password);
  const session = company ? { role: "entreprise" as const, company: company.id, name: company.name } : { role: "direction" as const };
  return Response.json({ home: company ? "/espace" : "/lundi" }, { headers: { "set-cookie": sessionCookie(seal(session)) } });
});
