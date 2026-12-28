import dns from "node:dns";
import { promisify } from "node:util";
import { MongoClient, type Db } from "mongodb";
import { COLLECTIONS } from "./schema";

declare global {
  var __pixagentMongoClientPromise: Promise<MongoClient> | undefined;
  var __pixagentMongoUri: string | undefined;
}

const resolveSrvSys = promisify(dns.resolveSrv);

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

async function resolveSrvUriWithPublicDns(srvUri: string): Promise<string> {
  const parsed = new URL(srvUri);
  const host = parsed.hostname;
  const resolver = new dns.Resolver();
  resolver.setServers(["1.1.1.1", "8.8.8.8"]);

  const resolveSrv = promisify(resolver.resolveSrv.bind(resolver));
  const resolveTxt = promisify(resolver.resolveTxt.bind(resolver));

  const [srvRecords, txtRecords] = await Promise.all([
    resolveSrv(`_mongodb._tcp.${host}`),
    resolveTxt(host).catch(() => [] as string[][]),
  ]);

  if (!srvRecords.length) {
    throw new Error(`No SRV records found for ${host}.`);
  }

  const seeds = srvRecords.map((record) => `${record.name}:${record.port}`).join(",");
  const auth = parsed.username
    ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ""}@`
    : "";

  const params = new URLSearchParams();
  for (const chunk of txtRecords) {
    const txtParams = new URLSearchParams(chunk.join(""));
    txtParams.forEach((value, key) => {
      if (!params.has(key)) params.set(key, value);
    });
  }
  parsed.searchParams.forEach((value, key) => {
    params.set(key, value);
  });
  if (!params.has("tls") && !params.has("ssl")) {
    params.set("tls", "true");
  }

  const pathname = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : `/${getMongoDbName()}`;
  const query = params.toString();
  return `mongodb://${auth}${seeds}${pathname}${query ? `?${query}` : ""}`;
}

async function connectWithSrvFallback(uri: string): Promise<MongoClient> {
  let effectiveUri = uri;

  if (uri.startsWith("mongodb+srv://")) {
    try {
      const host = new URL(uri).hostname;
      await resolveSrvSys(`_mongodb._tcp.${host}`);
    } catch {
      // System c-ares resolver can fail (e.g., EBADRESP on link-local IPv6 DNS); fall back to public DNS SRV lookup.
      effectiveUri = await resolveSrvUriWithPublicDns(uri);
    }
  }

  const client = new MongoClient(effectiveUri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
  });

  return client.connect();
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Add your MongoDB connection URL to .env.");
  }

  if (globalThis.__pixagentMongoClientPromise && globalThis.__pixagentMongoUri === uri) {
    return globalThis.__pixagentMongoClientPromise;
  }

  const promise = connectWithSrvFallback(uri).catch((error) => {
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

export function formatMongoError(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Failed to connect to MongoDB.";
  if (raw.includes("SSL alert number 80") || raw.includes("tlsv1 alert internal error")) {
    return "MongoDB Atlas closed the TLS handshake (SSL alert 80). Allow your current IP (or 0.0.0.0/0) in MongoDB Atlas → Network Access and confirm the cluster is active.";
  }
  return raw;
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
      error: formatMongoError(error),
    };
  }
}
