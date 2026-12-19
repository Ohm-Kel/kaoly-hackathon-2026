import { handle } from "@/lib/api";
import { createCompany, SignUp } from "@/lib/org";
import { seal, sessionCookie } from "@/lib/session";
/** Opens a company account and signs in. */
export const POST = (req: Request) => handle(async () => {
  const company = await createCompany(SignUp.parse(await req.json()));
  return Response.json({ home: "/espace" }, { status: 201, headers: { "set-cookie": sessionCookie(seal({ role: "entreprise", company: company.id, name: company.name })) } });
});
