import { csvFile } from "@/lib/accounting";
import { handle } from "@/lib/api";
import { companyDocuments, companyOf } from "@/lib/org";
export const dynamic = "force-dynamic";
/** The company comes from the session, never from the request. */
export const GET = (req: Request) => handle(async () => csvFile(await companyDocuments(companyOf(req), "approved")));
