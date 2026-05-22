/**
 * Room identity: maps room code -> playerId (Clerk userId) for WS connections.
 * The global player identity is now managed by Clerk; we only persist per-room
 * so the WS can reconnect after page reload.
 */
export function setRoomIdentity(code: string, playerId: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`pbr.room.${code}`, playerId);
}

export function getRoomIdentity(code: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(`pbr.room.${code}`);
}

export function clearRoomIdentity(code: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(`pbr.room.${code}`);
}
