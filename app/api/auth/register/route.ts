import { NextResponse } from "next/server";
import { createSession, createUserAccount, sessionCookieOptions } from "../../../../lib/auth";
import { apiErrorResponse, requireMongoResponse } from "../../../../lib/api-utils";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const blocked = requireMongoResponse();
  if (blocked) return blocked;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 80) : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const workspaceName = typeof body?.workspaceName === "string" ? body.workspaceName.trim().slice(0, 80) : "";

  if (!name || !email || !email.includes("@")) {
    return Response.json({ error: "Valid name and email are required." }, { status: 400 });
  }
  if (password.length < 8) {
    return Response.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  try {
    const user = await createUserAccount({ name, email, password, workspaceName });
    const { token, expiresAt } = await createSession(user.id);
    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set({
      ...sessionCookieOptions(expiresAt),
      value: token,
    });
    return response;
  } catch (error) {
    return apiErrorResponse(error, "Registration failed. Please try again.");
  }
}
