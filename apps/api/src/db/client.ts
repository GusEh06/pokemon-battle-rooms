import { MongoClient, type Db } from "mongodb";

const url = process.env.MONGO_URL || "mongodb://localhost:27017";
const dbName = process.env.MONGO_DB || "pokemon_battle";

let client: MongoClient | null = null;
let db: Db | null = null;

export async function getDb(): Promise<Db> {
  if (db) return db;
  client = new MongoClient(url);
  await client.connect();
  db = client.db(dbName);
  await ensureIndexes(db);
  return db;
}

async function ensureIndexes(db: Db) {
  await db.collection("pokemon").createIndex({ pokedexId: 1 }, { unique: true });
  await db.collection("pokemon").createIndex({ name: 1 });
  await db.collection("pokemon").createIndex({ types: 1 });
  await db.collection("moves").createIndex({ moveId: 1 }, { unique: true });
  await db.collection("types").createIndex({ name: 1 }, { unique: true });
  await db.collection("rooms").createIndex({ code: 1 }, { unique: true });
  await db.collection("rooms").createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 6 });
  await db.collection("users").createIndex({ clerkUserId: 1 }, { unique: true });
}
