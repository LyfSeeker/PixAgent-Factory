import { apiErrorResponse, requireAuthUser } from "../../../../lib/api-utils";
import { completeScheduledTask } from "../../../../lib/factory-store";

export const runtime = "nodejs";

export async function PATCH(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  try {
    const scheduledTask = await completeScheduledTask(id, auth.user.id);
    if (!scheduledTask) {
      return Response.json({ error: "Scheduled task not found." }, { status: 404 });
    }
    return Response.json({ scheduledTask });
  } catch (error) {
    return apiErrorResponse(error, "Failed to complete scheduled task.");
  }
}
