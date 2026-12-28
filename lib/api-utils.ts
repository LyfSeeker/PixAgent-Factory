import { isMongoConfigured } from "./db/mongodb";

export function requireMongoResponse(): Response | null {
  if (!isMongoConfigured()) {
    return Response.json(
      { error: "MongoDB is not configured. Set MONGODB_URI in .env and run npm run db:migrate." },
      { status: 503 },
    );
  }
  return null;
}

export function apiErrorResponse(error: unknown, fallbackMessage: string): Response {
  const message = error instanceof Error ? error.message : fallbackMessage;
  const status = message.includes("not found") || message.includes("does not exist") ? 404 : 500;
  return Response.json({ error: message }, { status });
}

