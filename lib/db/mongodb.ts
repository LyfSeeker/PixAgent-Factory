import { MongoClient, type Db } from "mongodb";
import { COLLECTIONS } from "./schema";

declare global {
  var __pixagentMongoClientPromise: Promise<MongoClient> | undefined;
  var __pixagentMongoUri: string | undefined;
}

export function getMongoUri(): string {
  return (process.env.MONGODB_URI ?? process.env.MONGODB_URL ?? "").trim();
}

export function isMongoConfigured(): boolean {
  return getMongoUri().length > 0;
}

export function getMongoDbName(): string {
  const configured = (process.env.MONGODB_DB ?? "").trim();
  if (configured) return configured;
  const uri = getMongoUri();
  if (uri) {
    try {
      const parsed = new URL(uri);
      const pathDb = parsed.pathname.replace(/^\/+/, "").split("/")[0];
      if (pathDb) return decodeURIComponent(pathDb);
    } catch {
      // Ignore malformed URI here; MongoClient will surface a clear connection error.
    }
  }
  return "pixagent_factory";
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Add your MongoDB connection URL to .env.");
  }

  if (globalThis.__pixagentMongoClientPromise && globalThis.__pixagentMongoUri === uri) {
    return globalThis.__pixagentMongoClientPromise;
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });

  const promise = client.connect().catch((error) => {
    if (globalThis.__pixagentMongoClientPromise === promise) {
      globalThis.__pixagentMongoClientPromise = undefined;
      globalThis.__pixagentMongoUri = undefined;
    }
    throw error;
  });

  globalThis.__pixagentMongoClientPromise = promise;
  globalThis.__pixagentMongoUri = uri;
  return promise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(getMongoDbName());
}

export async function checkDbHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  dbName: string;
  collections: Record<string, number>;
  error?: string;
}> {
  const dbName = getMongoDbName();
  if (!isMongoConfigured()) {
    return {
      configured: false,
      connected: false,
      dbName,
      collections: {},
      error: "MONGODB_URI is empty. Add your MongoDB URL to .env and run npm run db:migrate.",
    };
  }

  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    const counts = await Promise.all(
      Object.values(COLLECTIONS).map(async (name) => {
        const exists = (await db.listCollections({ name }).toArray()).length > 0;
        const count = exists ? await db.collection(name).countDocuments() : 0;
        return [name, count] as const;
      }),
    );

    return {
      configured: true,
      connected: true,
      dbName,
      collections: Object.fromEntries(counts),
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      dbName,
      collections: {},
      error: error instanceof Error ? error.message : "Failed to connect to MongoDB.",
    };
  }
}

