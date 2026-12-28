import { apiErrorResponse, requireAuthUser } from "../../../lib/api-utils";
import { createProject, getFactory } from "../../../lib/factory-store";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  try {
    const snapshot = await getFactory(auth.user);
    return Response.json({ projects: snapshot.projects });
  } catch (error) {
    return apiErrorResponse(error, "Failed to load projects.");
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 1_000) : "";
  const targetDate = typeof body?.targetDate === "string" && body.targetDate.trim() ? body.targetDate.trim() : null;

  if (!name) {
    return Response.json({ error: "Project name is required." }, { status: 400 });
  }

  try {
    const project = await createProject(auth.user.id, {
      name,
      description: description || "Scoped studio project",
      targetDate,
    });
    return Response.json({ project }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create project.");
  }
}
