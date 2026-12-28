import { apiErrorResponse, requireMongoResponse } from "../../../lib/api-utils";
import { createTask, getAgent, getFactory, type Environment, type TaskStatus } from "../../../lib/factory-store";

export const runtime = "nodejs";

const taskStatuses: TaskStatus[] = ["queued", "running", "blocked", "needs_review", "done"];

export async function GET() {
  const snapshot = await getFactory();
  return Response.json(snapshot);
}

export async function POST(request: Request) {
  const blocked = requireMongoResponse();
  if (blocked) return blocked;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 160) : "";
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 4_000) : "";
  const agentId = typeof body?.agentId === "string" ? body.agentId.trim() : "";
  const projectId = typeof body?.projectId === "string" && body.projectId.trim() ? body.projectId.trim() : null;
  const evidence = typeof body?.evidence === "string" ? body.evidence.trim().slice(0, 500) : "";
  const nextDecision = typeof body?.nextDecision === "string" ? body.nextDecision.trim().slice(0, 500) : "";
  const blocker = typeof body?.blocker === "string" && body.blocker.trim() ? body.blocker.trim().slice(0, 500) : null;
  const environment: Environment | undefined =
    body?.environment === "Remote" ? "Remote" : body?.environment === "Local" ? "Local" : undefined;
  const status = taskStatuses.includes(body?.status as TaskStatus) ? (body?.status as TaskStatus) : undefined;
  const steps = Array.isArray(body?.steps)
    ? body.steps.filter((s): s is string => typeof s === "string")
    : undefined;

  if (!title || !agentId) {
    return Response.json({ error: "Task title and assigned coworker are required." }, { status: 400 });
  }

  try {
    const agent = await getAgent(agentId);
    if (!agent) {
      return Response.json({ error: "Assigned coworker was not found in the database." }, { status: 404 });
    }

    const task = await createTask({
      title,
      description: description || title,
      agentId,
      projectId,
      evidence: evidence || "Work output and review notes",
      nextDecision: nextDecision || "Review completed work",
      environment,
      status,
      blocker,
      steps,
    });
    return Response.json({ task }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create task.");
  }
}
