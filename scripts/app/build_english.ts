/** Writes web/public/en.json: every fixed sentence of the screens, in English. Run from web/: npx tsx --env-file=.env.local ../scripts/app/build_english.ts */
import { existsSync, globSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { toEnglish } from "../../web/lib/translate";
const { parse } = createRequire(join(process.cwd(), "package.json"))("next/dist/compiled/babel/parser") as { parse: (code: string, o: object) => unknown };
type Tree = { type?: string; value?: unknown; name?: { name?: string }; callee?: { name?: string }; quasis?: { value: { cooked: string } }[]; expressions?: unknown[] } & Record<string, unknown>;
const FILE = "public/en.json", found = new Set<string>();
const add = (s: string) => { const t = s.replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); if (/\p{L}{2}/u.test(t) && t.length < 1500) found.add(t); };
for (const file of globSync(["app/**/*.tsx", "lib/ui/*.{ts,tsx}", "lib/{roles,rules,org,placeCall}.ts", "lib/pricing/*.ts", "lib/db/*.ts", "lib/intelligence/{lundi,interventions,performance}.ts", "app/api/**/route.ts"])) {
  if (/test|sturdy|Translate/.test(file)) continue;
  const visit = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(visit);
    if (!n || typeof n !== "object") return;
    const x = n as Tree;
    if (x.type === "ImportDeclaration" || (x.type === "JSXAttribute" && /^(className|href|id|d|name|viewBox|type)$/.test(x.name?.name ?? "")) || (x.type === "CallExpression" && x.callee?.name === "cn")) return;
    if (x.type === "JSXText") add(x.value as string);
    const s = x.type === "StringLiteral" ? x.value as string : x.type === "TemplateLiteral" && !x.expressions?.length ? x.quasis![0].value.cooked : null;
    if (s && (/[À-ÿ]/.test(s) || /^[A-Z][a-zà-ÿ']+( |$)/.test(s) || /^[a-z' ]+ [a-z' ]+$/.test(s)) && !/[<>{}=;[\]]|\b(px|py|text|rounded)-/.test(s)) add(s);
    for (const [k, v] of Object.entries(x)) if (k !== "loc" && k !== "extra" && typeof v === "object") visit(v);
  };
  visit(parse(readFileSync(file, "utf8"), { sourceType: "module", plugins: ["typescript", ...(file.endsWith("x") ? ["jsx"] : [])] }));
}
const old = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) as Record<string, string> : {}, todo = [...found].filter((t) => !old[t]), packs: string[][] = [];
for (let i = 0; i < todo.length; i += 25) packs.push(todo.slice(i, i + 25));
let failed = 0;
const work = async () => { for (let p = packs.shift(); p; p = packs.shift()) { const r = await toEnglish(p) ?? await toEnglish(p); if (r) p.forEach((t, i) => { old[t] = r[i]; }); else failed += p.length; } };
await Promise.all(Array.from({ length: 8 }, work));
/** Words a translator cannot guess without seeing the screen. */
Object.assign(old, { "Mon": "My", "travail": "work", "à": "to", "HT": "ex VAT", "Changer de poste": "Change role", "Connexions": "Connections", "Outils": "Tools", "Entrer": "Enter", "Relances": "Reminders", "Brévane garde ses outils": "Brévane keeps its tools", "Client absent": "Customer absent",
  "J'ai fini, je raconte": "I'm done, let me report", "L'assistant estime la durée, puis t'appelle.": "The assistant estimates the time, then calls you.", "Qui êtes-vous ?": "Who are you?" });
writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(old).filter(([k]) => found.has(k)).sort(([a], [b]) => a.localeCompare(b))), null, 0)}\n`);
console.log("sentences", found.size, "translated now", todo.length - failed, "failed", failed);
