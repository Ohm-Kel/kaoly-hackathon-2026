import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ReportError } from "./db/reports";
import { StoreError } from "./db/store";
import { AccessError } from "./session";

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Same error shape for every route; internals are logged, never returned. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try { return await fn(); } catch (e) {
    if (e instanceof ZodError) return fail(`Données invalides : ${e.issues[0]?.path.join(".")} ${e.issues[0]?.message}`, 400);
    if (e instanceof SyntaxError) return fail("JSON invalide", 400);
    if (e instanceof ReportError || e instanceof AccessError) return fail(e.message, e.status);
    console.error(e);
    return e instanceof StoreError ? fail(e.message, 503) : fail("Erreur interne", 500);
  }
}
