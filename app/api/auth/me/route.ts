import { updateUserProfile } from "../../../../lib/auth";
import { apiErrorResponse, requireAuthUser } from "../../../../lib/api-utils";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;
  return Response.json({ user: auth.user });
}

export async function PATCH(request: Request) {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = typeof body?.name === "string" ? body.name : undefined;
  const workspaceName = typeof body?.workspaceName === "string" ? body.workspaceName : undefined;

  try {
    const user = await updateUserProfile(auth.user.id, { name, workspaceName });
    if (!user) {
      return Response.json({ error: "Account not found." }, { status: 404 });
    }
    return Response.json({ user });
  } catch (error) {
    return apiErrorResponse(error, "Could not update profile.");
  }
}
