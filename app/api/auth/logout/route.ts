import { NextResponse } from "next/server";
import { revokeCurrentSession, SESSION_COOKIE_NAME } from "../../../../lib/auth";

export const runtime = "nodejs";

export async function POST() {
  await revokeCurrentSession();
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
