import { Hono } from "hono";
import { pokedex } from "./routes/pokedex";
import { rooms } from "./routes/rooms";
import { user } from "./routes/user";
import { payments } from "./routes/payments";
import { hub } from "./ws/hub";

const app = new Hono();

// CORS
app.use("*", async (c, next) => {
  const origin = c.req.header("origin") || "*";
  c.res.headers.set("Access-Control-Allow-Origin", origin);
  c.res.headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  c.res.headers.set("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (c.req.method === "OPTIONS") return c.body(null, 204);
  await next();
});

app.get("/health", (c) => c.json({ ok: true }));
app.route("/api", pokedex);
app.route("/api", rooms);
app.route("/api", user);
app.route("/api", payments);

const port = Number(process.env.API_PORT || 3001);

const server = Bun.serve<{ code: string; playerId: string }>({
  port,
  fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/ws/rooms/")) {
      const code = url.pathname.split("/").pop()?.toUpperCase() || "";
      const playerId = url.searchParams.get("playerId") || "";
      if (!code || !playerId) return new Response("missing code/playerId", { status: 400 });
      const ok = server.upgrade(req, { data: { code, playerId } });
      if (ok) return undefined as any;
      return new Response("ws upgrade failed", { status: 400 });
    }
    return app.fetch(req);
  },
  websocket: {
    open(ws) {
      hub.onOpen(ws as any).catch(console.error);
    },
    message(ws, msg) {
      hub.onMessage(ws as any, typeof msg === "string" ? msg : msg.toString()).catch(console.error);
    },
    close(ws) {
      hub.onClose(ws as any).catch(console.error);
    },
  },
});

console.log(`API listening on :${server.port}`);
