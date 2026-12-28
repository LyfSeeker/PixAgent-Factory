import { apiErrorResponse, requireAuthUser } from "../../../lib/api-utils";
import { createTaskStep } from "../../../lib/factory-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const taskId = typeof body?.taskId === "string" ? body.taskId.trim() : "";
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 160) : "";

  if (!taskId || !title) {
    return Response.json({ error: "Task ID and step title are required." }, { status: 400 });
  }

  try {
    const step = await createTaskStep(auth.user.id, { taskId, title });
    if (!step) {
      return Response.json({ error: "Task not found." }, { status: 404 });
    }
    return Response.json({ step }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create work plan step.");
  }
}
