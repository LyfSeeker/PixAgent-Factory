import { apiErrorResponse, requireAuthUser } from "../../../../lib/api-utils";
import { updateAgent, type AgentStatus, type Environment } from "../../../../lib/factory-store";

export const runtime = "nodejs";

const agentStatuses: AgentStatus[] = ["working", "waiting", "approval", "blocked", "idle", "complete"];

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = typeof body?.name === "string" ? body.name : undefined;
  const role = typeof body?.role === "string" ? body.role : undefined;
  const environment: Environment | undefined =
    body?.environment === "Remote" ? "Remote" : body?.environment === "Local" ? "Local" : undefined;
  const status = agentStatuses.includes(body?.status as AgentStatus) ? (body?.status as AgentStatus) : undefined;
  const capacity = typeof body?.capacity === "number" ? body.capacity : undefined;

  try {
    const agent = await updateAgent(id, auth.user.id, { name, role, environment, status, capacity });
    if (!agent) {
      return Response.json({ error: "Coworker not found." }, { status: 404 });
    }
    return Response.json({ agent });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update coworker.");
  }
}
