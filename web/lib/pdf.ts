/** A small PDF writer, with no dependency: text in Helvetica, on A4 pages. Enough for the file joined to the office email. */
export interface Line { text: string; right?: string; bold?: boolean; size?: number; gap?: number; indent?: number; soft?: boolean }
const SIGNS: Record<string, number> = { "€": 0x80, "’": 0x92, "‘": 0x91, "“": 0x93, "”": 0x94, "–": 0x96, "—": 0x97, "…": 0x85, "œ": 0x9c, "Œ": 0x8c, "•": 0x95 };
/** The letters a standard PDF font knows (Windows-1252), written as text a PDF accepts. */
const encode = (s: string) => [...s.normalize("NFC").replace(/[\u202f\u2009\u00a0\s]/g, " ")].map((c) => {
  const n = SIGNS[c] ?? (c.charCodeAt(0) < 256 && c.length === 1 ? c.charCodeAt(0) : 63);
  return n === 40 || n === 41 || n === 92 ? `\\${String.fromCharCode(n)}` : n > 126 || n < 32 ? `\\${n.toString(8).padStart(3, "0")}` : String.fromCharCode(n);
}).join("");
/** Width of a letter, in thousandths of the font size; a little wide on purpose, so that no line leaves the page. */
const width = (s: string, size: number) => [...s].reduce((t, c) => t + (/[ilj.,;:'|!]/.test(c) ? 280 : /[\s()frt-]/.test(c) ? 335 : /[mwMW%]/.test(c) ? 890 : /[A-ZÀ-Þ—]/.test(c) ? 722 : 560), 0) * size / 1000;
const LEFT = 56, RIGHT = 539, TOP = 786, BOTTOM = 56;

export function pdf(lines: Line[]): Buffer {
  const pages: string[][] = [[]];
  let y = TOP;
  const put = (text: string, x: number, size: number, bold: boolean, soft: boolean) => pages.at(-1)!.push(`BT /F${bold ? 2 : 1} ${size} Tf ${soft ? "0.4 0.4 0.38" : "0.14 0.15 0.13"} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${encode(text)}) Tj ET`);
  for (const { text, right, bold = false, size = 10.5, gap = 0, indent = 0, soft = false } of lines) {
    const room = RIGHT - LEFT - indent - (right ? width(right, size) + 16 : 0), rows = [""];
    for (const word of text.split(/\s+/).flatMap((w) => w.match(/.{1,60}/gu) ?? [])) {
      const longer = rows.at(-1) ? `${rows.at(-1)} ${word}` : word;
      if (width(longer, size) > room && rows.at(-1)) rows.push(word); else rows[rows.length - 1] = longer;
    }
    y -= gap;
    rows.forEach((row, i) => {
      y -= size * 1.4;
      if (y < BOTTOM) { pages.push([]); y = TOP - size * 1.4; }
      put(row, LEFT + indent, size, bold, soft);
      if (right && i === 0) put(right, RIGHT - width(right, size), size, bold, soft);
    });
  }
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] >>`,
    ...["Helvetica", "Helvetica-Bold"].map((f) => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`),
    ...pages.flatMap((p, i) => [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${p.join("\n").length} >>\nstream\n${p.join("\n")}\nendstream`])];
  let out = "%PDF-1.4\n";
  const at = objects.map((o, i) => { const start = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return start; });
  const table = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
