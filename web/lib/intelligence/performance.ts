/** What the CEO follows: recorded facts by branch, one labelled projection, our own measures, and what happened in this demonstration. */
import durations from "@/data/durations.json";
import data from "@/data/performance.json";
import { list } from "@/lib/db/store";
export const BRANCHES = data.branches;
const DAYS = 365;
/** Cash that would arrive earlier, once, if Lyon invoiced its visits as fast as Paris. Not extra revenue. */
export function lyonProjection() {
  const { Lyon, Paris } = BRANCHES, saved = Lyon.invoiceDays - Paris.invoiceDays;
  return { from: Lyon.invoiceDays, to: Paris.invoiceDays, yearHT: Lyon.visitsHT, cash: Math.round((Lyon.visitsHT / DAYS) * saved) };
}
export async function getPerformance() {
  const [reports, drafts, approvals] = await Promise.all([list("reports"), list("drafts"), list("approvals")]);
  const ok = drafts.filter((d) => d.status === "approved"), sum = (x: typeof ok) => Math.round(x.reduce((s, d) => s + (d.totalHT ?? 0), 0) * 100) / 100;
  return { branches: BRANCHES, projection: lyonProjection(), usual: { Paris: durations.check.Paris.finished, Lyon: durations.check.Lyon.finished },
    live: { reports: reports.length, spoken: reports.filter((r) => r.source === "voice").length, invoices: ok.filter((d) => d.kind === "invoice").length, invoicedHT: sum(ok.filter((d) => d.kind === "invoice")),
      pending: drafts.filter((d) => d.status === "pending").length, letters: approvals.filter((a) => a.targetId.startsWith("RELANCE-")).length, trips: approvals.filter((a) => a.role === "dispatcher" && a.note === "cancel").length } };
}
