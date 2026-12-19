import { csvFile } from "@/lib/accounting";
import { fail, handle } from "@/lib/api";
import { requireKey } from "@/lib/connect";
import { companyDocuments } from "@/lib/org";
import { documentList } from "@/lib/db/documents";
export const dynamic = "force-dynamic";
/** Approved invoices and quotes, ready for the accounting tool. ?status=pending or rejected for the others, ?format=csv for a file. */
export const GET = (req: Request) => handle(async () => {
  const company = await requireKey(req), q = new URL(req.url).searchParams;
  const status = q.get("status") ?? "approved", format = q.get("format") ?? "json";
  if (!["approved", "pending", "rejected"].includes(status)) return fail("status : approved, pending ou rejected", 400);
  if (!["json", "csv"].includes(format)) return fail("format : json ou csv", 400);
  const found = company ? await companyDocuments(company, status) : await documentList(status);
  return format === "csv" ? csvFile(found) : Response.json({ documents: found });
});
