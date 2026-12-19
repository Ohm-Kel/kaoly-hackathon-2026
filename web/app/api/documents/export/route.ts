import { csvFile } from "@/lib/accounting";
import { handle } from "@/lib/api";
import { documentList } from "@/lib/db/documents";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => csvFile(await documentList("approved")));
