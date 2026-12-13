import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { getDb } from "./db";
import { env } from "./env";
import { generateToken } from "./password";
import type { PublicUser, SessionRow, UserRow } from "./types";

export const SESSION_COOKIE = "uh_session";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function toPublicUser(user: UserRow): PublicUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    status: user.status,
    emailVerified: Boolean(user.email_verified),
    createdAt: user.created_at,
  };
}

export async function createSession(userId: string, ip: string | null, userAgent: string | null): Promise<string> {
  const db = getDb();
  const token = generateToken(32);
  const now = new Date();
  const expires = new Date(now.getTime() + env.sessionTtlHours * 60 * 60 * 1000);
  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, ip, user_agent, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(generateToken(12), userId, hashToken(token), expires.toISOString(), ip, userAgent, now.toISOString());
  await setSessionCookie(token, env.sessionTtlHours * 60 * 60);
  return token;
}

export async function setSessionCookie(token: string, maxAgeSeconds: number): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export interface SessionContext {
  user: UserRow;
  session: SessionRow;
  token: string;
}

export async function getSessionUser(): Promise<SessionContext | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const session = db
    .prepare("SELECT * FROM sessions WHERE token_hash = ?")
    .get(hashToken(token)) as SessionRow | undefined;
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(session.id);
    return null;
  }
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(session.user_id) as UserRow | undefined;
  if (!user || user.status === "deleted") return null;
  return { user, session, token };
}

export async function destroySession(token?: string): Promise<void> {
  const store = await cookies();
  const value = token ?? store.get(SESSION_COOKIE)?.value;
  if (value) {
    getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(value));
  }
  await clearSessionCookie();
}

export async function destroyAllUserSessions(userId: string, exceptToken?: string): Promise<void> {
  const db = getDb();
  if (exceptToken) {
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").run(userId, hashToken(exceptToken));
  } else {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  }
}
