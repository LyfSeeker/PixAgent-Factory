import { apiErrorResponse, requireMongoResponse } from "../../../../lib/api-utils";
import { completeScheduledTask } from "../../../../lib/factory-store";

export const runtime = "nodejs";

export async function PATCH(_request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = requireMongoResponse();
  if (blocked) return blocked;

  const { id } = await context.params;
  try {
    const scheduledTask = await completeScheduledTask(id);
    if (!scheduledTask) {
      return Response.json({ error: "Scheduled task not found." }, { status: 404 });
    }
    return Response.json({ scheduledTask });
  } catch (error) {
    return apiErrorResponse(error, "Failed to complete scheduled task.");
  }
}

