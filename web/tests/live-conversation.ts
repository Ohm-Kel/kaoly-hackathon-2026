/** Live check with the real model (costs a few cents): node --env-file=.env.local --import tsx tests/live-conversation.ts */
import { converse } from "../lib/intelligence/conversation";
import { getInterventions } from "../lib/intelligence/interventions";
import { buildDrafts } from "../lib/pricing/drafts";
import { PARTS } from "../lib/pricing/engine";
import type { Message, Report } from "../lib/types";

async function main() {
  const all = await getInterventions();
  const ref = Object.keys(PARTS).find((r) => /ventilateur/i.test(PARTS[r][0]))!;
  const pick = (branch: string) => all.find((v) => v.branch === branch && v.type === "depannage")!;
  const cases: [string, string, string[], string, number, string][] = [
    ["Paris, no reference", "Paris", ["Oui c'est réparé, j'ai changé le ventilateur, une heure dix", "Non, je ne l'ai pas", "Non rien d'autre", "Oui"], "repaired", 0, "orange"],
    ["Lyon, exact reference", "Lyon", [`Oui c'est réparé, j'ai remplacé le ventilateur ${ref}, un seul, une heure dix`, "Non rien d'autre", "Oui", "Oui"], "repaired", 1, "green"],
    ["Lyon, client absent", "Lyon", ["Le client était absent, je suis reparti", "Non rien d'autre", "Oui", "Oui"], "client_absent", 0, "green"],
    ["Paris, no part", "Paris", ["C'est réparé, j'ai nettoyé le condenseur, quarante minutes", "Non aucune pièce", "Non rien d'autre", "Oui"], "repaired", 0, "green"],
  ];
  const run = async ([name, branch, answers, outcome, parts, level]: (typeof cases)[number]) => {
    const visit = pick(branch), messages: Message[] = [], log = [`\n== ${name} (${visit.id})`];
    let done = false, ok = false;
    try {
      for (let turn = 0; turn < 9 && !done; turn++) {
        const t = Date.now();
        const r = await converse(visit, messages);
        log.push(`AI ${Date.now() - t}ms: ${r.reply}`);
        done = r.done;
        if (done) {
          const report = { ...r.report!, id: "x", visitId: visit.id, createdAt: "", source: "voice", transcript: messages } as unknown as Report;
          const drafts = buildDrafts(visit, report);
          ok = report.outcome === outcome && report.parts.length === parts && drafts[0]?.level === level;
          for (const d of drafts) log.push(`DRAFT ${d.level} ${d.totalHT} ${d.checks.map((c) => `${c.level}:${c.text}`).join(" | ")}`);
          break;
        }
        messages.push({ role: "assistant", text: r.reply });
        const text = r.reply.startsWith("Bilan") ? "Oui" : turn === 0 ? answers[0] : /référence exacte/.test(r.reply) ? answers[1]
          : outcome === "repaired" && /termin|répar/i.test(r.reply) ? "Oui c'est réparé" : /dur|temps|minutes/i.test(r.reply) ? "Une heure dix" : "Non rien d'autre";
        messages.push({ role: "technician", text });
        log.push(`TECH: ${text}`);
      }
    } catch (e) { log.push(`ERROR ${(e as { status?: number }).status ?? ""} ${(e as Error).message}`); }
    log.push(ok ? "PASS" : "FAIL");
    console.log(log.join("\n"));
    return ok;
  };
  const results = await Promise.all(cases.map(run));
  process.exitCode = results.every(Boolean) ? 0 : 1;
}
main();
