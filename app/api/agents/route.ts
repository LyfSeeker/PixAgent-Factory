import { apiErrorResponse, requireAuthUser } from "../../../lib/api-utils";
import { createAgent, getFactory, type Environment } from "../../../lib/factory-store";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  try {
    const snapshot = await getFactory(auth.user);
    return Response.json({ agents: snapshot.agents });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load coworkers.");
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 80) : "";
  const role = typeof body?.role === "string" ? body.role.trim().slice(0, 120) : "Full-stack Engineer";
  const environment: Environment = body?.environment === "Remote" ? "Remote" : "Local";
  const capacity = typeof body?.capacity === "number" ? body.capacity : undefined;
  const skills = Array.isArray(body?.skills)
    ? body.skills.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 10)
    : undefined;
  const tools = Array.isArray(body?.tools)
    ? body.tools.filter((t): t is string => typeof t === "string" && t.trim().length > 0).slice(0, 10)
    : undefined;

  if (!name) {
    return Response.json({ error: "Coworker name is required." }, { status: 400 });
  }

  try {
    const agent = await createAgent(auth.user.id, { name, role, environment, capacity, skills, tools });
    return Response.json({ agent }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create coworker.");
  }
}
