import { Hono } from "hono";
import Stripe from "stripe";
import { getDb } from "../db/client";
import type { PokemonDoc, UserDoc } from "../db/schemas";
import { requireAuth } from "../middleware/auth";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const WEB_ORIGIN = process.env.WEB_ORIGIN || "http://localhost:3000";
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "";

const SHOWDOWN = "https://play.pokemonshowdown.com/sprites";
function fixMegaSlug(slug: string): string {
  return slug.toLowerCase().replace(/-mega-x$/, "-megax").replace(/-mega-y$/, "-megay");
}
function megaFrontSprite(megaName: string): string {
  return `${SHOWDOWN}/ani/${fixMegaSlug(megaName)}.gif`;
}

const PRICES = {
  shiny: 99,   // $0.99 USD in cents
  mega: 299,   // $2.99 USD in cents
};

type Env = { Variables: { userId: string } };
export const payments = new Hono<Env>();

/**
 * POST /api/payments/checkout
 * Creates a Stripe Checkout Session for purchasing a shiny or mega.
 * Body: { pokedexId: number, type: "shiny" | "mega" }
 */
payments.post("/payments/checkout", requireAuth, async (c) => {
  const userId = c.get("userId") as string;
  const body = await c.req.json().catch(() => ({}));
  const { pokedexId, type } = body as { pokedexId: number; type: "shiny" | "mega" };

  if (!pokedexId || !["shiny", "mega"].includes(type)) {
    return c.json({ error: "invalid body" }, 400);
  }

  const db = await getDb();
  const pokemon = await db.collection<PokemonDoc>("pokemon").findOne({ pokedexId });
  if (!pokemon) return c.json({ error: "pokemon not found" }, 404);

  // Check if already owned
  const userDoc = await db.collection<UserDoc>("users").findOne({ clerkUserId: userId });
  if (type === "shiny" && userDoc?.shinysOwned.includes(pokedexId)) {
    return c.json({ error: "already owned" }, 409);
  }
  if (type === "mega" && userDoc?.megasOwned.includes(pokedexId)) {
    return c.json({ error: "already owned" }, 409);
  }
  if (type === "mega" && !pokemon.megaEvolution) {
    return c.json({ error: "this pokemon has no mega evolution" }, 400);
  }

  const productName =
    type === "shiny"
      ? `Shiny ${pokemon.displayName}`
      : `${pokemon.megaEvolution!.displayName}`;

  const productDescription =
    type === "shiny"
      ? `Desbloquea la forma shiny de ${pokemon.displayName} para combates`
      : `Desbloquea la Mega Evolución de ${pokemon.displayName}`;

  const imageUrl =
    type === "shiny"
      ? pokemon.sprites.frontShinyAnimated || pokemon.sprites.frontStatic
      : megaFrontSprite(pokemon.megaEvolution!.name);

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: productName,
            description: productDescription,
            images: imageUrl ? [imageUrl] : [],
          },
          unit_amount: PRICES[type],
        },
        quantity: 1,
      },
    ],
    mode: "payment",
    success_url: `${WEB_ORIGIN}/shop/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${WEB_ORIGIN}/`,
    metadata: {
      clerkUserId: userId,
      pokedexId: String(pokedexId),
      purchaseType: type,
    },
  });

  return c.json({ url: session.url });
});

/**
 * POST /api/payments/webhook
 * Stripe webhook: grants inventory on completed payment.
 */
payments.post("/payments/webhook", async (c) => {
  const sig = c.req.header("stripe-signature") || "";
  const rawBody = await c.req.text();

  let event: Stripe.Event;
  try {
    if (WEBHOOK_SECRET && WEBHOOK_SECRET !== "whsec_placeholder_run_stripe_cli") {
      event = stripe.webhooks.constructEvent(rawBody, sig, WEBHOOK_SECRET);
    } else {
      // Dev mode: skip signature verification
      event = JSON.parse(rawBody) as Stripe.Event;
    }
  } catch (err: any) {
    console.error("Webhook signature failed:", err.message);
    return c.json({ error: "webhook error" }, 400);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const { clerkUserId, pokedexId, purchaseType } = session.metadata || {};

    if (!clerkUserId || !pokedexId || !purchaseType) {
      return c.json({ error: "missing metadata" }, 400);
    }

    const db = await getDb();
    const pid = parseInt(pokedexId, 10);

    if (purchaseType === "shiny") {
      await db.collection<UserDoc>("users").updateOne(
        { clerkUserId },
        {
          $addToSet: { shinysOwned: pid },
          $setOnInsert: { megasOwned: [], createdAt: new Date() },
        },
        { upsert: true }
      );
      console.log(`✓ shiny #${pid} unlocked for ${clerkUserId}`);
    } else if (purchaseType === "mega") {
      await db.collection<UserDoc>("users").updateOne(
        { clerkUserId },
        {
          $addToSet: { megasOwned: pid },
          $setOnInsert: { shinysOwned: [], createdAt: new Date() },
        },
        { upsert: true }
      );
      console.log(`✓ mega #${pid} unlocked for ${clerkUserId}`);
    }
  }

  return c.json({ received: true });
});
