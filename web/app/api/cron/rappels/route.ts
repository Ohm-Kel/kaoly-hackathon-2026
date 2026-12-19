/** The daily round, started by the hosting service every morning (see vercel.json). */
import { createHash, timingSafeEqual } from "node:crypto";
import { fail, handle } from "@/lib/api";
import { remindCompanies } from "@/lib/org";
import { remind } from "@/lib/rules";
export const dynamic = "force-dynamic";
const hash = (s: string) => createHash("sha256").update(s).digest();
export const GET = (req: Request) => handle(async () => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !timingSafeEqual(hash(req.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`))) return fail("Accès refusé", 401);
  return Response.json({ ...(await remind(false)), companies: await remindCompanies() });
});
