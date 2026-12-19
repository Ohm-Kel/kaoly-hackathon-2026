/** Reads a schedule exported from any tool: comma, semicolon or tab, quotes, accents in UTF-8 or Windows-1252. */
export async function readTable(file: File): Promise<{ headers: string[]; rows: string[][] }> {
  if (file.size > 3_000_000) throw new Error("Fichier trop lourd : 3 Mo au maximum");
  const bytes = await file.arrayBuffer();
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { text = new TextDecoder("windows-1252").decode(bytes); }
  if (text.startsWith("PK") || text.includes("\u0000")) throw new Error("Ce fichier n'est pas un CSV. Depuis Excel : Enregistrer sous, puis CSV");
  const table = parse(text.replace(/^\uFEFF/, "")).filter((r) => r.some((c) => c.trim()));
  const headers = (table[0] ?? []).map((h) => h.trim());
  if (headers.length < 2 || table.length < 2) throw new Error("Il faut une ligne de titres, au moins deux colonnes et une visite");
  if (headers.some((h) => !h) || new Set(headers).size !== headers.length) throw new Error("Chaque colonne doit avoir un titre différent");
  if (headers.length > 40) throw new Error("40 colonnes au maximum");
  return { headers, rows: table.slice(1) };
}
export function parse(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0], sep = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const out: string[][] = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { out.at(-1)!.push(cell); cell = ""; }
    else if (c === "\n") { out.at(-1)!.push(cell.replace(/\r$/, "")); cell = ""; out.push([]); }
    else cell += c;
  }
  if (cell || out.at(-1)!.length) out.at(-1)!.push(cell);
  return out;
}
/** 2026-12-01, 01/12/2026 and 01/12/26 all become 2026-12-01. Anything else is left empty. */
export function isoDate(s: string): string | null {
  const a = s.trim().match(/^(\d{4})-(\d\d)-(\d\d)/), b = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/);
  const iso = a ? `${a[1]}-${a[2]}-${a[3]}` : b ? `${b[3].length === 2 ? `20${b[3]}` : b[3]}-${b[2].padStart(2, "0")}-${b[1].padStart(2, "0")}` : null;
  const d = iso ? new Date(`${iso}T00:00:00Z`) : null;
  return d && !Number.isNaN(+d) && d.toISOString().slice(0, 10) === iso ? iso : null;
}
