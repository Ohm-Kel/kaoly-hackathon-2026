import { handle } from "@/lib/api";
import { documents } from "@/lib/db/documents";
import { toRecover } from "@/lib/intelligence/lundi";
import { mailReady } from "@/lib/mail";
import { clientToken } from "@/lib/session";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => Response.json({
  mail: mailReady(), recover: await toRecover(), documents: (await documents()).map((d) => ({ ...d, clientLink: d.draft.status === "approved" ? `/client/${clientToken(d.draft.id)}` : null })) }));
