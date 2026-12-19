import { handle } from "@/lib/api";
import { documents } from "@/lib/db/documents";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => Response.json({ documents: await documents() }));
