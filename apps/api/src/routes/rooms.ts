import { Hono } from "hono";
import { customAlphabet } from "nanoid";
import { getDb } from "../db/client";
import type { MoveDoc, PokemonDoc, RoomDoc, TeamPokemon, UserDoc } from "../db/schemas";
import { instantiatePokemon } from "../battle/instantiate";
import { broadcastRoomState, hub } from "../ws/hub";
import { requireAuth } from "../middleware/auth";

const codeGen = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);

type Env = { Variables: { userId: string } };
export const rooms = new Hono<Env>();

// POST /api/rooms — create a new room (requires auth)
rooms.post("/rooms", requireAuth, async (c) => {
  const userId = c.get("userId") as string;
  const body = await c.req.json().catch(() => ({}));
  const name = (body.name || "Trainer").toString().slice(0, 16);
  const db = await getDb();
  const code = codeGen();
  const room: RoomDoc = {
    code,
    status: "waiting",
    players: [
      {
        id: userId,
        name,
        ready: false,
        team: [],
        activeIndex: 0,
        connected: false,
        megaUsed: false,
      },
    ],
    createdAt: new Date(),
  };
  await db.collection<RoomDoc>("rooms").insertOne(room);
  return c.json({ code, playerId: userId });
});

// POST /api/rooms/:code/join — join an existing room (requires auth)
rooms.post("/rooms/:code/join", requireAuth, async (c) => {
  const userId = c.get("userId") as string;
  const code = (c.req.param("code") ?? "").toUpperCase();
  const body = await c.req.json().catch(() => ({}));
  const name = (body.name || "Rival").toString().slice(0, 16);
  const db = await getDb();
  const room = await db.collection<RoomDoc>("rooms").findOne({ code });
  if (!room) return c.json({ error: "room not found" }, 404);
  if (room.players.length >= 2) return c.json({ error: "room full" }, 400);
  if (room.players.find((p) => p.id === userId)) return c.json({ error: "already in room" }, 400);

  await db.collection<RoomDoc>("rooms").updateOne(
    { code },
    {
      $push: {
        players: {
          id: userId,
          name,
          ready: false,
          team: [],
          activeIndex: 0,
          connected: false,
          megaUsed: false,
        } as any,
      },
      $set: { status: "ready_check" },
    }
  );
  const updated = await db.collection<RoomDoc>("rooms").findOne({ code });
  if (updated) broadcastRoomState(updated);
  return c.json({ code, playerId: userId });
});

// GET /api/rooms/:code — public room info
rooms.get("/rooms/:code", async (c) => {
  const code = (c.req.param("code") ?? "").toUpperCase();
  const db = await getDb();
  const room = await db.collection<RoomDoc>("rooms").findOne({ code }, { projection: { _id: 0 } });
  if (!room) return c.json({ error: "not found" }, 404);
  return c.json({ room });
});

// POST /api/rooms/:code/team — set team (requires auth)
// Body: { pokedexIds: number[], shinyIds?: number[], megaIds?: number[] }
rooms.post("/rooms/:code/team", requireAuth, async (c) => {
  const userId = c.get("userId") as string;
  const code = (c.req.param("code") ?? "").toUpperCase();
  const body = await c.req.json();
  const pokedexIds: number[] = body.pokedexIds || [];
  const shinyIds: number[] = body.shinyIds || [];
  const megaIds: number[] = body.megaIds || [];

  if (pokedexIds.length < 1 || pokedexIds.length > 6)
    return c.json({ error: "invalid team" }, 400);

  const db = await getDb();
  const room = await db.collection<RoomDoc>("rooms").findOne({ code });
  if (!room) return c.json({ error: "room not found" }, 404);
  const player = room.players.find((p) => p.id === userId);
  if (!player) return c.json({ error: "player not in room" }, 403);

  // Fetch user inventory to validate shiny/mega selections
  const userDoc = await db.collection<UserDoc>("users").findOne({ clerkUserId: userId });
  const ownedShinys = userDoc?.shinysOwned || [];
  const ownedMegas = userDoc?.megasOwned || [];

  // Only allow shiny/mega if actually owned
  const validShinyIds = shinyIds.filter((id) => ownedShinys.includes(id));
  const validMegaIds = megaIds.filter((id) => ownedMegas.includes(id));

  const docs = await db
    .collection<PokemonDoc>("pokemon")
    .find({ pokedexId: { $in: pokedexIds } })
    .toArray();
  const allMoveIds = Array.from(new Set(docs.flatMap((d) => d.moveIds)));
  const moveDocs = await db.collection<MoveDoc>("moves").find({ moveId: { $in: allMoveIds } }).toArray();
  const moveMap = new Map(moveDocs.map((m) => [m.moveId, m]));

  const team: TeamPokemon[] = [];
  for (const id of pokedexIds) {
    const d = docs.find((x) => x.pokedexId === id);
    if (!d) continue;
    const moves = d.moveIds.map((mid) => moveMap.get(mid)).filter(Boolean) as MoveDoc[];
    team.push(
      instantiatePokemon(d, moves, 50, {
        shiny: validShinyIds.includes(id),
        megaUnlocked: validMegaIds.includes(id) && !!d.megaEvolution,
      })
    );
  }

  await db.collection<RoomDoc>("rooms").updateOne(
    { code, "players.id": userId },
    { $set: { "players.$.team": team, "players.$.ready": false, "players.$.activeIndex": 0, "players.$.megaUsed": false } }
  );
  const updated = await db.collection<RoomDoc>("rooms").findOne({ code });
  if (updated) broadcastRoomState(updated);
  return c.json({ ok: true });
});

// POST /api/rooms/:code/ready — toggle ready (requires auth)
// When both players are ready, triggers coin flip → draft phase.
rooms.post("/rooms/:code/ready", requireAuth, async (c) => {
  const userId = c.get("userId") as string;
  const code = (c.req.param("code") ?? "").toUpperCase();
  const body = await c.req.json();
  const ready = !!body.ready;
  const db = await getDb();
  await db.collection<RoomDoc>("rooms").updateOne(
    { code, "players.id": userId },
    { $set: { "players.$.ready": ready } }
  );
  const updated = await db.collection<RoomDoc>("rooms").findOne({ code });
  if (!updated) return c.json({ error: "not found" }, 404);

  // If both ready and we're still in ready_check, start coin flip
  if (
    updated.players.length === 2 &&
    updated.players.every((p) => p.ready) &&
    updated.status === "ready_check"
  ) {
    await hub.startCoinFlipForRoom(code);
  } else {
    broadcastRoomState(updated);
  }
  return c.json({ ok: true });
});
