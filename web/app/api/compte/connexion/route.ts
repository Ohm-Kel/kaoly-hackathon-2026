import { z } from "zod";
import { handle } from "@/lib/api";
import { logIn } from "@/lib/org";
import { deviceCookie, seal, sessionCookie, shownPassword } from "@/lib/session";
export const dynamic = "force-dynamic";
const Body = z.object({ name: z.string().max(60), password: z.string().max(100) });
/** The demonstration password, as long as it is meant to be read. */
export const GET = () => handle(async () => Response.json({ demo: shownPassword() }));
export const POST = (req: Request) => handle(async () => {
  const { name, password } = Body.parse(await req.json()), company = await logIn(name, password);
  // Brévane: the device is recognised, then each person chooses their post.
  return Response.json({ home: company ? "/espace" : "/connexion" }, { headers: { "set-cookie": company ? sessionCookie(seal({ role: "entreprise", company: company.id, name: company.name })) : deviceCookie() } });
});
