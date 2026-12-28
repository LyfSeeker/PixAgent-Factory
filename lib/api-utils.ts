import { getSessionUser } from "./auth";
import { isMongoConfigured } from "./db/mongodb";
import type { PublicUser } from "./db/types";

export function requireMongoResponse(): Response | null {
  if (!isMongoConfigured()) {
    return Response.json({ error: "Service temporarily unavailable." }, { status: 503 });
  }
  return null;
}

export async function requireAuthUser(): Promise<{ user: PublicUser } | { response: Response }> {
  const blocked = requireMongoResponse();
  if (blocked) return { response: blocked };

  const user = await getSessionUser();
  if (!user) {
    return { response: Response.json({ error: "Authentication required." }, { status: 401 }) };
  }
  return { user };
}

export function apiErrorResponse(error: unknown, fallbackMessage: string): Response {
  const raw = error instanceof Error ? error.message : fallbackMessage;
  if (raw.includes("not found") || raw.includes("does not exist")) {
    return Response.json({ error: raw }, { status: 404 });
  }
  if (raw.includes("already exists")) {
    return Response.json({ error: raw }, { status: 409 });
  }
  if (raw.includes("SSL alert") || raw.includes("Mongo") || raw.includes("querySrv") || raw.includes("ECONN")) {
    return Response.json({ error: "Service temporarily unavailable. Please try again." }, { status: 503 });
  }
  return Response.json({ error: fallbackMessage }, { status: 500 });
}
