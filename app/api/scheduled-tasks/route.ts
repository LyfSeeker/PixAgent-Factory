import { apiErrorResponse, requireMongoResponse } from "../../../lib/api-utils";
import { createScheduledTask, getFactory } from "../../../lib/factory-store";

export const runtime = "nodejs";

export async function GET() {
  const snapshot = await getFactory();
  return Response.json({ scheduledTasks: snapshot.scheduledTasks });
}

export async function POST(request: Request) {
  const blocked = requireMongoResponse();
  if (blocked) return blocked;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 160) : "";
  const agentId = typeof body?.agentId === "string" ? body.agentId.trim() : "";
  const dueAt = typeof body?.dueAt === "string" ? body.dueAt.trim() : "";
  const taskId = typeof body?.taskId === "string" && body.taskId.trim() ? body.taskId.trim() : null;
  const projectId = typeof body?.projectId === "string" && body.projectId.trim() ? body.projectId.trim() : null;

  if (!title || !agentId || !dueAt || Number.isNaN(Date.parse(dueAt))) {
    return Response.json({ error: "Valid title, coworker, and schedule time are required." }, { status: 400 });
  }

  try {
    const schedule = await createScheduledTask({ title, agentId, dueAt, taskId, projectId });
    return Response.json({ scheduledTask: schedule }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to schedule task.");
  }
}

