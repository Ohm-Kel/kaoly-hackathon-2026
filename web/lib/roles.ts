/** Who can open what. One table for the menu, the pages and the server. */
export type Role = "direction" | "regulation" | "technicien" | "bureau" | "entreprise";
/** `company`: only for the role "entreprise", a customer of Premier Passage other than Brévane. */
export interface Session { role: Role; company?: string; technicianId?: string; name?: string }

export const ROLES: Record<Role, { label: string; text: string; home: string; pages: string[]; api: string[] }> = {
  direction: { label: "Direction", text: "Les décisions de la semaine et la signature des gros devis", home: "/lundi", pages: ["/lundi", "/regulation", "/bureau", "/relances", "/clients", "/connexions"],
    api: ["/api/demo", "/api/relances", "/api/clients", "/api/lundi", "/api/recommendations", "/api/documents", "/api/reports", "/api/visits", "/api/interventions", "/api/preflight", "/api/parts", "/api/connexions"] },
  regulation: { label: "Régulation", text: "Vérifier que chaque trajet est utile", home: "/regulation", pages: ["/regulation"],
    api: ["/api/visits", "/api/interventions", "/api/preflight", "/api/parts", "/api/brief"] },
  technicien: { label: "Technicien", text: "Ses visites du jour et son compte rendu", home: "/technicien", pages: ["/technicien"],
    api: ["/api/visits", "/api/brief", "/api/follow-ups", "/api/conversation", "/api/reports", "/api/calls"] },
  bureau: { label: "Bureau", text: "Factures et devis à valider", home: "/bureau", pages: ["/bureau", "/relances", "/clients", "/connexions"],
    api: ["/api/relances", "/api/clients", "/api/documents", "/api/reports", "/api/visits", "/api/connexions"] },
  entreprise: { label: "Entreprise", text: "L'espace privé d'une entreprise", home: "/espace", pages: ["/espace"], api: ["/api/espace"] },
};
/** Brévane's four posts, open in one click. */
export const DEMO_ROLES: Role[] = ["direction", "regulation", "technicien", "bureau"];
/** Open without signing in: signing in itself, the parts list, the phone operator, the API, which has its own keys,
 *  the customer's link, which is signed like the technician's, the company accounts, and the daily job, which has its own secret. */
export const PUBLIC_API = ["/api/connexion", "/api/catalogue", "/api/calls/voice", "/api/calls/status", "/api/v1", "/api/client", "/api/cron", "/api/compte", "/api/rapport", "/api/traduction"];
export const PAGES = ["/lundi", "/regulation", "/technicien", "/bureau", "/relances", "/clients", "/connexions", "/espace"];

const under = (path: string, roots: string[]) => roots.some((r) => path === r || path.startsWith(`${r}/`));
export const isPublicApi = (path: string) => under(path, PUBLIC_API);
export const isPage = (path: string) => under(path, PAGES);
export const mayOpen = (role: Role, path: string) => under(path, path.startsWith("/api/") ? ROLES[role].api : ROLES[role].pages);
/** The people who can open this page, the one it was made for first. */
export const rolesFor = (path: string) => (Object.keys(ROLES) as Role[]).filter((r) => mayOpen(r, path)).sort((a, b) => Number(ROLES[b].home === path) - Number(ROLES[a].home === path));
