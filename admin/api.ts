// The admin page's calls to the server (index.ts), and what comes back.
export interface Catalog {
  species: { id: string; name: string; variants: { id: string; name: string }[] }[];
  items: { id: string; kind: "plant" | "decor" | "gear" | "tool"; name: string }[];
  sizes: Record<string, { name: string; maxPets: number; maxItems: number }>;
}
export interface Listed { id: string; name: string; pet_count: number; rev: number | null; online: boolean }
export interface Tank { i: number; name: string; size: string; water: string; gear: string[]; items: string[]; pets: { name: string; species: string; dead: boolean }[] }
export interface Save {
  rev: number; updatedAt: string; device: string; cents: number; food: Record<string, number>; medicine: number; conditioner: number; saltMix: number;
  storage: Record<string, number>; tanks: Tank[];
}
export interface Player { id: string; name: string; lastSeen: string; online: boolean; hasSave: boolean; save: Save | null; log: { at: string; what: string; done_at: string | null }[] }

/** the sign-in has run out (or never was) */
export class SignedOut extends Error {}

export async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const r = await fetch("/admin/api" + path, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== "/login") throw new SignedOut("Signed out");
  if (!r.ok) throw new Error(j.error || "Error " + r.status);
  return j;
}
export const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
