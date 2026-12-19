import { PARTS } from "@/lib/pricing/engine";
export const dynamic = "force-static";
export const GET = () => Response.json({ parts: Object.entries(PARTS).map(([ref, [label]]) => ({ ref, label })) });
