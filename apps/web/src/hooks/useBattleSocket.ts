import { useEffect, useRef, useState } from "react";
import { WS_URL } from "../lib/api";

export type WsMessage =
  | { type: "room:state"; room: any }
  | { type: "coin:flip"; firstPlayerId: string; result: "red" | "master" }
  | { type: "draft:start"; room: any }
  | { type: "draft:action"; action: any; draft: any }
  | { type: "draft:complete"; room: any }
  | { type: "battle:start"; room: any }
  | { type: "turn:resolved"; events: any[]; room: any }
  | { type: "battle:end"; winnerId: string }
  | { type: "error"; error: string }
  | { type: "pong" };

export function useBattleSocket(code: string, playerId: string | null, onMessage: (m: WsMessage) => void) {
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const handlerRef = useRef(onMessage);
  handlerRef.current = onMessage;

  useEffect(() => {
    if (!code || !playerId) return;
    const ws = new WebSocket(`${WS_URL}/ws/rooms/${code}?playerId=${playerId}`);
    wsRef.current = ws;
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = (ev) => {
      try {
        handlerRef.current(JSON.parse(ev.data));
      } catch {}
    };
    const ping = setInterval(() => {
      if (ws.readyState === 1) ws.send(JSON.stringify({ type: "ping" }));
    }, 20000);
    return () => {
      clearInterval(ping);
      ws.close();
    };
  }, [code, playerId]);

  function send(payload: any) {
    if (wsRef.current?.readyState === 1) wsRef.current.send(JSON.stringify(payload));
  }

  return { connected, send };
}
