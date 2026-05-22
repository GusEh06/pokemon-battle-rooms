const env = (import.meta as any).env || {};
export const API_URL =
  (typeof window !== "undefined" && (window as any).__PUBLIC_API_URL) ||
  env.PUBLIC_API_URL ||
  "http://localhost:3001";
export const WS_URL =
  (typeof window !== "undefined" && (window as any).__PUBLIC_WS_URL) ||
  env.PUBLIC_WS_URL ||
  "ws://localhost:3001";

// Auth token — set via setAuthToken() after Clerk session is ready
let _authToken: string | null = null;
export function setAuthToken(token: string | null) {
  _authToken = token;
}

async function jfetch<T = any>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (_authToken) headers["Authorization"] = `Bearer ${_authToken}`;
  if (init?.headers) Object.assign(headers, init.headers);

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

export const api = {
  // Pokédex (public)
  listPokemon: (params: { limit?: number; offset?: number; type?: string; q?: string } = {}) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v != null && sp.set(k, String(v)));
    return jfetch<{ items: any[]; total: number }>(`/api/pokemon?${sp.toString()}`);
  },
  getPokemon: (id: number) => jfetch<{ pokemon: any; moves: any[]; evolutionChain: any[] }>(`/api/pokemon/${id}`),
  listTypes: () => jfetch<{ items: any[] }>(`/api/types`),

  // Rooms (auth required)
  createRoom: (name: string) =>
    jfetch<{ code: string; playerId: string }>(`/api/rooms`, {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  joinRoom: (code: string, name: string) =>
    jfetch<{ code: string; playerId: string }>(`/api/rooms/${code}/join`, {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  getRoom: (code: string) => jfetch<{ room: any }>(`/api/rooms/${code}`),
  setTeam: (
    code: string,
    pokedexIds: number[],
    shinyIds: number[] = [],
    megaIds: number[] = []
  ) =>
    jfetch(`/api/rooms/${code}/team`, {
      method: "POST",
      body: JSON.stringify({ pokedexIds, shinyIds, megaIds }),
    }),
  setReady: (code: string, ready: boolean) =>
    jfetch(`/api/rooms/${code}/ready`, {
      method: "POST",
      body: JSON.stringify({ ready }),
    }),

  // User inventory (auth required)
  getInventory: () =>
    jfetch<{ shinysOwned: number[]; megasOwned: number[] }>(`/api/user/inventory`),

  // Payments (auth required)
  createCheckout: (pokedexId: number, type: "shiny" | "mega") =>
    jfetch<{ url: string }>(`/api/payments/checkout`, {
      method: "POST",
      body: JSON.stringify({ pokedexId, type }),
    }),
};
