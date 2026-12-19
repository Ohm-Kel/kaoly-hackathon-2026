"use client";
import { createContext, useContext } from "react";
import type { Role, Session } from "../roles";
import { call } from "./api";
const Context = createContext<Session | null>(null);
export const SessionProvider = Context.Provider;
export const useSession = () => useContext(Context);
/** Signs in, then opens the page with a full load, so that nothing from the previous person stays on screen. */
export async function enter(role: Role, to: string, technicianId?: string, code?: string) {
  await call("/api/connexion", { role, ...(technicianId ? { technicianId, code } : {}) });
  location.assign(to);
}
