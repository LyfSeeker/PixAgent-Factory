import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, isMongoConfigured } from "./db/mongodb";
import { COLLECTIONS } from "./db/schema";
import type { PublicUser, SessionRecord, UserRecord } from "./db/types";

export const SESSION_COOKIE_NAME = "pixagent_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    workspaceName: user.workspaceName,
    createdAt: user.createdAt,
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function sessionCookieOptions(expiresAt?: Date) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    ...(expiresAt ? { expires: expiresAt } : {}),
  };
}

export async function createUserAccount(input: {
  name: string;
  email: string;
  password: string;
  workspaceName?: string;
}): Promise<PublicUser> {
  const db = await getDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await db.collection<UserRecord>(COLLECTIONS.users).findOne({ email: normalizedEmail });
  if (existing) {
    throw new Error("An account with this email already exists.");
  }

  const timestamp = new Date().toISOString();
  const user: UserRecord = {
    id: `user-${crypto.randomUUID()}`,
    name: input.name.trim().slice(0, 80),
    email: normalizedEmail,
    workspaceName: (input.workspaceName ?? "").trim().slice(0, 80) || `${input.name.trim().split(" ")[0] || "My"}'s Studio`,
    passwordHash: hashPassword(input.password),
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await db.collection<UserRecord>(COLLECTIONS.users).insertOne(user);
  return toPublicUser(user);
}

export async function authenticateUser(email: string, password: string): Promise<PublicUser | null> {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = await db.collection<UserRecord>(COLLECTIONS.users).findOne({ email: normalizedEmail });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return null;
  }
  return toPublicUser(user);
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAtDate = new Date(Date.now() + SESSION_TTL_MS);
  const session: SessionRecord = {
    id: `sess-${crypto.randomUUID()}`,
    userId,
    tokenHash: hashToken(token),
    expiresAt: expiresAtDate.toISOString(),
    createdAt: new Date().toISOString(),
  };

  await db.collection<SessionRecord>(COLLECTIONS.sessions).insertOne(session);
  return { token, expiresAt: expiresAtDate };
}

export async function getSessionUser(): Promise<PublicUser | null> {
  if (!isMongoConfigured()) return null;

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  try {
    const db = await getDb();
    const session = await db.collection<SessionRecord>(COLLECTIONS.sessions).findOne({
      tokenHash: hashToken(rawToken),
    });
    if (!session) return null;

    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      await db.collection<SessionRecord>(COLLECTIONS.sessions).deleteOne({ id: session.id });
      return null;
    }

    const user = await db
      .collection<UserRecord>(COLLECTIONS.users)
      .findOne({ id: session.userId }, { projection: { _id: 0, passwordHash: 0 } });
    if (!user) return null;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      workspaceName: user.workspaceName,
      createdAt: user.createdAt,
    };
  } catch {
    return null;
  }
}

export async function updateUserProfile(
  userId: string,
  patch: { name?: string; workspaceName?: string },
): Promise<PublicUser | null> {
  const db = await getDb();
  const updates: Partial<UserRecord> = { updatedAt: new Date().toISOString() };
  if (typeof patch.name === "string" && patch.name.trim()) {
    updates.name = patch.name.trim().slice(0, 80);
  }
  if (typeof patch.workspaceName === "string" && patch.workspaceName.trim()) {
    updates.workspaceName = patch.workspaceName.trim().slice(0, 80);
  }

  await db.collection<UserRecord>(COLLECTIONS.users).updateOne({ id: userId }, { $set: updates });
  const updated = await db
    .collection<UserRecord>(COLLECTIONS.users)
    .findOne({ id: userId }, { projection: { _id: 0, passwordHash: 0 } });
  if (!updated) return null;
  return {
    id: updated.id,
    name: updated.name,
    email: updated.email,
    workspaceName: updated.workspaceName,
    createdAt: updated.createdAt,
  };
}

export async function revokeCurrentSession(): Promise<void> {
  if (!isMongoConfigured()) return;
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return;
  try {
    const db = await getDb();
    await db.collection<SessionRecord>(COLLECTIONS.sessions).deleteOne({ tokenHash: hashToken(rawToken) });
  } catch {
    // Ignore cleanup errors on logout.
  }
}

