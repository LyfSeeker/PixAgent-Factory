import { apiErrorResponse, requireAuthUser } from "../../../../../lib/api-utils";
import { getTask, updateTask, type Environment, type TaskStatus } from "../../../../../lib/factory-store";

export const runtime = "nodejs";

const statuses: TaskStatus[] = ["queued", "running", "blocked", "needs_review", "done"];

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  try {
    if (!(await getTask(id, auth.user.id))) {
      return Response.json({ error: "Task not found." }, { status: 404 });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const title = typeof body?.title === "string" ? body.title.trim().slice(0, 160) : undefined;
    const description = typeof body?.description === "string" ? body.description.trim().slice(0, 4_000) : undefined;
    const agentId = typeof body?.agentId === "string" && body.agentId.trim() ? body.agentId.trim() : undefined;
    const projectId =
      typeof body?.projectId === "string"
        ? body.projectId.trim() || null
        : body?.projectId === null
          ? null
          : undefined;
    const status = statuses.includes(body?.status as TaskStatus) ? (body?.status as TaskStatus) : undefined;
    const progress = typeof body?.progress === "number" ? body.progress : undefined;
    const blocker = typeof body?.blocker === "string" ? body.blocker.slice(0, 500) : body?.blocker === null ? null : undefined;
    const evidence = typeof body?.evidence === "string" ? body.evidence.slice(0, 500) : undefined;
    const nextDecision = typeof body?.nextDecision === "string" ? body.nextDecision.slice(0, 500) : undefined;
    const environment: Environment | undefined =
      body?.environment === "Remote" ? "Remote" : body?.environment === "Local" ? "Local" : undefined;

    const task = await updateTask(id, auth.user.id, {
      title,
      description,
      agentId,
      projectId,
      status,
      progress,
      blocker,
      evidence,
      nextDecision,
      environment,
    });
    return Response.json({ task });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update task.");
  }
}
