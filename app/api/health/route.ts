import { checkDbHealth } from "../../../lib/db/mongodb";

export const runtime = "nodejs";

export async function GET() {
  const health = await checkDbHealth();
  return Response.json({
    ...health,
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
  });
}

