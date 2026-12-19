import { handle } from "@/lib/api";
import { getLundi } from "@/lib/intelligence/lundi";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => Response.json(await getLundi()));
