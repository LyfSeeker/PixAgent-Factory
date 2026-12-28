import { getDb, isMongoConfigured } from "../../../lib/db/mongodb";

export const runtime = "nodejs";

export async function GET() {
  if (!isMongoConfigured()) {
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return Response.json({ status: "ok" });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
