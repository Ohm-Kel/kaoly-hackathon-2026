/** Runs before every page and API call: each person only reaches their own screens. */
import { NextResponse, type NextRequest } from "next/server";
import { isPage, isPublicApi, mayOpen } from "./lib/roles";
import { knowsBrevane, sessionOf } from "./lib/session";

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl, api = pathname.startsWith("/api/");
  if (pathname === "/connexion" && !knowsBrevane(req)) { // Brévane's posts open after its password, once per device
    const to = new URL("/compte", req.url);
    to.searchParams.set("suite", pathname + search);
    return NextResponse.redirect(to);
  }
  if (api ? isPublicApi(pathname) : !isPage(pathname)) return NextResponse.next();
  const session = sessionOf(req);
  if (session && mayOpen(session.role, pathname)) return NextResponse.next();
  if (api) return NextResponse.json({ error: session ? "Votre poste n'a pas accès à cette information" : "Connectez-vous d'abord" }, { status: session ? 403 : 401 });
  const to = new URL(pathname.startsWith("/espace") ? "/compte" : "/connexion", req.url);
  to.searchParams.set("suite", pathname + search);
  return NextResponse.redirect(to);
}
export const config = { matcher: ["/((?!_next/|spheres/|.*\\.[a-z0-9]+$).*)"] };
