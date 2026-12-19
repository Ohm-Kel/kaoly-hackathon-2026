"use client";
import { Languages } from "lucide-react";
import { useEffect, useState } from "react";
/** The whole application in English, in one click. It rewrites the words inside the page's own text nodes and never moves a node, so React keeps working. */
const KEY = "pp-lang", ATTRIBUTES = ["placeholder", "aria-label", "title", "alt"], SKIP = "script,style,textarea,code,pre,.font-mono,[data-language]";
const words = new Map<string, string>();
const shown = new WeakMap<Node, Record<string, { from: string; to: string }>>();
const bare = (s: string) => s.replace(/\s+/g, " ").trim();
const HOURS = /^\d{1,2}:\d\d à \d{1,2}:\d\d$/;
let stop: (() => void) | null = null;

function start() {
  let live = true, timer: ReturnType<typeof setTimeout> | undefined, pause = 0;
  const missing = new Set<string>(), asking = new Set<string>(), refused = new Set<string>();
  const value = (n: Node, what: string) => what === "text" ? n.nodeValue ?? "" : (n as Element).getAttribute(what) ?? "";
  const write = (n: Node, what: string, text: string) => { if (what === "text") n.nodeValue = text; else (n as Element).setAttribute(what, text); };
  const one = (n: Node, what: string) => {
    const now = value(n, what), past = shown.get(n)?.[what];
    const key = bare(now);
    if (past?.to === now || (!/\p{L}{2}/u.test(key) && !HOURS.test(key))) return;
    const english = words.get(key) ?? (HOURS.test(key) ? key.replace(" à ", " to ") : undefined);
    if (english === undefined) { if (!refused.has(key) && key.length <= 1500) missing.add(key); return; }
    const to = now.match(/^\s*/)![0] + english + now.match(/\s*$/)![0];
    shown.set(n, { ...shown.get(n), [what]: { from: now, to } });
    if (to !== now) write(n, what, to);
  };
  const read = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) { if (root.parentElement && !root.parentElement.closest(SKIP)) one(root, "text"); return; }
    if (!(root instanceof Element)) return;
    const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = texts.nextNode(); n; n = texts.nextNode()) if (!n.parentElement?.closest(SKIP)) one(n, "text");
    for (const e of [root, ...root.querySelectorAll(ATTRIBUTES.map((a) => `[${a}]`).join())]) if (!e.closest("[data-language]")) for (const a of ATTRIBUTES) if (e.hasAttribute(a)) one(e, a);
  };
  const ask = async () => {
    const texts = [...missing].filter((t) => !asking.has(t) && !words.has(t));
    missing.clear();
    const packs: string[][] = [];
    for (let i = 0; i < texts.length; i += 20) packs.push(texts.slice(i, i + 20));
    await Promise.all(packs.slice(0, 6).map(async (pack) => {
      pack.forEach((t) => asking.add(t));
      try {
        const res = await fetch("/api/traduction", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texts: pack }) });
        if (res.status === 401) return pack.forEach((t) => refused.add(t)); // not signed in: the ready-made dictionary only
        if (!res.ok) throw new Error();
        const { texts: done } = (await res.json()) as { texts: string[] };
        pack.forEach((t, i) => words.set(t, done[i])); pause = 0;
      } catch { pause = Math.min(30_000, pause * 2 || 3000); } finally { pack.forEach((t) => asking.delete(t)); }
    }));
    if (live) again();
  };
  const again = () => { read(document.body); if (missing.size) later(); };
  const later = () => { clearTimeout(timer); timer = setTimeout(ask, Math.max(120, pause)); };
  const watch = new MutationObserver((changes) => { for (const c of changes) { if (c.type === "childList") c.addedNodes.forEach(read); else if (c.type === "characterData") read(c.target); else if (!(c.target as Element).closest("[data-language]")) one(c.target, c.attributeName!); } if (missing.size) later(); });
  watch.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  document.documentElement.lang = "en";
  again();
  return () => {
    live = false; clearTimeout(timer); watch.disconnect(); document.documentElement.lang = "fr";
    const back = (n: Node) => { for (const [what, { from, to }] of Object.entries(shown.get(n) ?? {})) if (value(n, what) === to) write(n, what, from); shown.delete(n); };
    const all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n: Node | null = all.currentNode; n; n = all.nextNode()) back(n);
  };
}

export function LanguageButton() {
  const [english, setEnglish] = useState(false);
  useEffect(() => { try { setEnglish(localStorage.getItem(KEY) === "en"); } catch { /* private mode: French */ } }, []);
  useEffect(() => {
    if (!english) return;
    let live = true;
    (words.size ? Promise.resolve() : fetch("/en.json").then((r) => r.json()).then((d: Record<string, string>) => { for (const [k, v] of Object.entries(d)) words.set(k, v); }).catch(() => {})).then(() => { if (live) stop = start(); });
    return () => { live = false; stop?.(); stop = null; };
  }, [english]);
  const change = () => { try { localStorage.setItem(KEY, english ? "fr" : "en"); } catch { /* kept for this page only */ } setEnglish(!english); };
  return <button type="button" data-language lang={english ? "fr" : "en"} onClick={change} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-medium hover:bg-line/50"><Languages className="size-4" aria-hidden />{english ? "Français" : "English"}</button>;
}
