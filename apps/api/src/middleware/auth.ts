import { createClerkClient, verifyToken } from "@clerk/backend";
import type { Context, Next } from "hono";

// Keep client for potential future use (users, etc.)
const _clerk = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY!,
  publishableKey: process.env.CLERK_PUBLISHABLE_KEY,
});

const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY!;

/** Extract Clerk userId from Bearer token. Sets c.set("userId", id) */
export async function requireAuth(c: Context<any>, next: Next) {
  const authHeader = c.req.header("Authorization");
  const token = authHeader?.replace("Bearer ", "").trim();
  if (!token) return c.json({ error: "unauthorized" }, 401);

  try {
    const payload = await verifyToken(token, { secretKey: CLERK_SECRET_KEY });
    c.set("userId", payload.sub as string);
    await next();
  } catch {
    return c.json({ error: "invalid token" }, 401);
  }
}

/** Optional auth: sets userId if valid token present, continues anyway */
export async function optionalAuth(c: Context<any>, next: Next) {
  const authHeader = c.req.header("Authorization");
  const token = authHeader?.replace("Bearer ", "").trim();
  if (token) {
    try {
      const payload = await verifyToken(token, { secretKey: CLERK_SECRET_KEY });
      c.set("userId", payload.sub as string);
    } catch {}
  }
  await next();
}
