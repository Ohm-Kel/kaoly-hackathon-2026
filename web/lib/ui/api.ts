"use client";
import { useCallback, useEffect, useState } from "react";

export async function call<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, body === undefined ? { cache: "no-store" }
    : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? `Le serveur a répondu ${res.status}`);
  return json as T;
}
/** Loads a URL and, if asked, refreshes it so the phone and the office see the same data. */
export function useApi<T>(url: string | null, refreshMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!url) return;
    let live = true;
    const load = () => call<T>(url).then((d) => { if (live) { setData(d); setError(null); } }, (e) => live && setError(e.message));
    load();
    const t = refreshMs ? setInterval(load, refreshMs) : undefined;
    return () => { live = false; clearInterval(t); };
  }, [url, refreshMs, version]);
  return { data, error, reload: useCallback(() => setVersion((v) => v + 1), []) };
}
