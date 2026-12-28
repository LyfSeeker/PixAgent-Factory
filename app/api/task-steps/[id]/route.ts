import { apiErrorResponse, requireAuthUser } from "../../../../lib/api-utils";
import { toggleTaskStep, type StepStatus } from "../../../../lib/factory-store";

export const runtime = "nodejs";

const validStatuses: StepStatus[] = ["pending", "active", "complete"];

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const status = validStatuses.includes(body?.status as StepStatus) ? (body?.status as StepStatus) : undefined;

  try {
    const result = await toggleTaskStep(id, auth.user.id, status);
    if (!result) {
      return Response.json({ error: "Work plan step not found." }, { status: 404 });
    }
    return Response.json(result);
  } catch (error) {
    return apiErrorResponse(error, "Failed to update work plan step.");
  }
}
