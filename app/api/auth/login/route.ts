import { NextResponse } from "next/server";
import { authenticateUser, createSession, sessionCookieOptions } from "../../../../lib/auth";
import { apiErrorResponse, requireMongoResponse } from "../../../../lib/api-utils";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const blocked = requireMongoResponse();
  if (blocked) return blocked;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return Response.json({ error: "Email and password are required." }, { status: 400 });
  }

  try {
    const user = await authenticateUser(email, password);
    if (!user) {
      return Response.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const { token, expiresAt } = await createSession(user.id);
    const response = NextResponse.json({ user });
    response.cookies.set({
      ...sessionCookieOptions(expiresAt),
      value: token,
    });
    return response;
  } catch (error) {
    return apiErrorResponse(error, "Sign-in failed. Please try again.");
  }
}
