import { Hono } from "hono";
import { getDb } from "../db/client";
import type { UserDoc } from "../db/schemas";
import { requireAuth } from "../middleware/auth";

type Env = { Variables: { userId: string } };
export const user = new Hono<Env>();

/** GET /api/user/inventory - returns the user's owned shinys and megas */
user.get("/user/inventory", requireAuth, async (c) => {
  const userId = c.get("userId") as string;
  const db = await getDb();

  let doc = await db.collection<UserDoc>("users").findOne({ clerkUserId: userId });
  if (!doc) {
    // Auto-create on first access
    const newUser: UserDoc = {
      clerkUserId: userId,
      shinysOwned: [],
      megasOwned: [],
      createdAt: new Date(),
    };
    await db.collection<UserDoc>("users").insertOne(newUser as any);
    doc = await db.collection<UserDoc>("users").findOne({ clerkUserId: userId });
  }

  return c.json({ shinysOwned: doc?.shinysOwned ?? [], megasOwned: doc?.megasOwned ?? [] });
});
