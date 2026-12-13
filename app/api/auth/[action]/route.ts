import { type NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { fail, ok, readJson, enforceRateLimit, assertMutationAllowed } from "@/lib/api";
import { hashPassword, verifyPassword, generateToken } from "@/lib/password";
import { createSession, destroySession, getSessionUser, toPublicUser } from "@/lib/session";
import { getEntitlement, planBadge } from "@/lib/plans";
import { audit } from "@/lib/audit";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/email";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  resendVerificationSchema,
} from "@/lib/validation";
import type { UserRow } from "@/lib/types";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function publicPayload(user: UserRow) {
  const entitlement = getEntitlement(user.id);
  return {
    user: toPublicUser(user),
    plan: { slug: entitlement.plan.slug, name: entitlement.plan.name, badge: planBadge(entitlement) },
    limits: entitlement.limits,
  };
}

async function handleRegister(req: NextRequest) {
  if (!env.registrationsEnabled) {
    return fail(503, "REGISTRATIONS_DISABLED", "New registrations are temporarily disabled.");
  }
  const limiter = enforceRateLimit(req, "auth:register", 10, 60);
  if (limiter) return limiter;
  const body = await readJson(req);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "INVALID_INPUT", parsed.error.issues[0]?.message || "Please check your details.", parsed.error.issues);
  }
  const db = getDb();
  const email = parsed.data.email.toLowerCase();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) return fail(409, "EMAIL_TAKEN", "An account with this email already exists.");

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, email, full_name, password_hash, role, status, email_verified, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'user', 'active', 0, ?, ?)`
  ).run(id, email, parsed.data.fullName, hashPassword(parsed.data.password), now, now);

  const token = generateToken(24);
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  db.prepare(
    `INSERT INTO email_tokens (id, user_id, token_hash, type, expires_at, created_at) VALUES (?, ?, ?, 'verification', ?, ?)`
  ).run(crypto.randomUUID(), id, hashToken(token), expires.toISOString(), now);

  const link = `${env.siteUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const result = await sendVerificationEmail(email, link);
  audit(id, "auth.register", "user", id, {});
  return ok(
    {
      user: publicPayload(db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow),
      emailChannel: result.channel,
      ...(env.exposeDevLinks || result.channel === "outbox" ? { devLink: link } : {}),
    },
    "Account created. Please verify your email to activate it."
  );
}

async function handleLogin(req: NextRequest) {
  const limiter = enforceRateLimit(req, "auth:login", 10, 60);
  if (limiter) return limiter;
  const body = await readJson(req);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", "Please enter a valid email and password.");
  const db = getDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    return fail(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }
  if (user.status === "suspended") return fail(403, "ACCOUNT_SUSPENDED", "This account has been suspended. Contact support.");
  if (user.status === "deleted") return fail(404, "ACCOUNT_NOT_FOUND", "Account not found.");
  if (!user.email_verified) {
    return fail(403, "EMAIL_NOT_VERIFIED", "Please verify your email address before logging in. Request a new link below.");
  }
  db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(new Date().toISOString(), user.id);
  await createSession(user.id, req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null, req.headers.get("user-agent"));
  audit(user.id, "auth.login", "user", user.id, {});
  return ok(publicPayload(user), "Logged in successfully.");
}

async function handleLogout() {
  await destroySession();
  return ok({}, "Logged out.");
}

async function handleForgotPassword(req: NextRequest) {
  const limiter = enforceRateLimit(req, "auth:forgot", 8, 60);
  if (limiter) return limiter;
  const body = await readJson(req);
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", "Please enter a valid email address.");
  const db = getDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.prepare("SELECT * FROM users WHERE email = ? AND status != 'deleted'").get(email) as UserRow | undefined;
  let devLink: string | null = null;
  if (user) {
    const token = generateToken(24);
    const expires = new Date(Date.now() + 60 * 60 * 1000);
    db.prepare(
      `INSERT INTO email_tokens (id, user_id, token_hash, type, expires_at, created_at) VALUES (?, ?, ?, 'password_reset', ?, ?)`
    ).run(crypto.randomUUID(), user.id, hashToken(token), expires.toISOString(), new Date().toISOString());
    const link = `${env.siteUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const result = await sendPasswordResetEmail(email, link);
    devLink = env.exposeDevLinks || result.channel === "outbox" ? link : null;
    audit(user.id, "auth.forgot_password", "user", user.id, {});
  }
  return ok(
    {
      message: "If an account exists for that email, a reset link has been sent.",
      ...(devLink ? { devLink } : {}),
    },
    "If an account exists for that email, a reset link has been sent."
  );
}

async function handleResetPassword(req: NextRequest) {
  const limiter = enforceRateLimit(req, "auth:reset", 10, 60);
  if (limiter) return limiter;
  const body = await readJson(req);
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", "The reset link is invalid or has expired.");
  const db = getDb();
  const tokenHash = hashToken(parsed.data.token);
  const token = db
    .prepare("SELECT * FROM email_tokens WHERE token_hash = ? AND type = 'password_reset' AND used_at IS NULL")
    .get(tokenHash) as { id: string; user_id: string; expires_at: string } | undefined;
  if (!token || new Date(token.expires_at).getTime() < Date.now()) {
    return fail(400, "TOKEN_INVALID", "This reset link is invalid or has expired.");
  }
  db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(
    hashPassword(parsed.data.password),
    new Date().toISOString(),
    token.user_id
  );
  db.prepare("UPDATE email_tokens SET used_at = ? WHERE id = ?").run(new Date().toISOString(), token.id);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(token.user_id);
  audit(token.user_id, "auth.reset_password", "user", token.user_id, {});
  return ok({}, "Password updated. You can now log in with your new password.");
}

async function handleVerifyEmail(req: NextRequest) {
  const body = await readJson(req).catch(() => null);
  const token = typeof body?.token === "string" ? body.token : new URL(req.url).searchParams.get("token") || "";
  if (!token) return fail(400, "TOKEN_INVALID", "Missing verification token.");
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM email_tokens WHERE token_hash = ? AND type = 'verification'")
    .get(hashToken(token)) as { id: string; user_id: string; expires_at: string; used_at: string | null } | undefined;
  if (!row) return fail(400, "TOKEN_INVALID", "This verification link is invalid.");
  if (row.used_at) {
    // Already verified — create a session so the user lands logged in.
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(row.user_id) as UserRow;
    if (user.email_verified) {
      await createSession(user.id, null, req.headers.get("user-agent"));
      return ok(publicPayload(user), "Email already verified. You are logged in.");
    }
    return fail(400, "TOKEN_INVALID", "This verification link is invalid.");
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return fail(400, "TOKEN_INVALID", "This verification link has expired. Please request a new one.");
  }
  db.prepare("UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?").run(new Date().toISOString(), row.user_id);
  db.prepare("UPDATE email_tokens SET used_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(row.user_id) as UserRow;
  await createSession(user.id, null, req.headers.get("user-agent"));
  audit(user.id, "auth.verify_email", "user", user.id, {});
  return ok(publicPayload(user), "Email verified. You are now logged in.");
}

async function handleResendVerification(req: NextRequest) {
  const limiter = enforceRateLimit(req, "auth:resend", 5, 60);
  if (limiter) return limiter;
  const body = await readJson(req);
  const parsed = resendVerificationSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", "Please enter a valid email address.");
  const db = getDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.prepare("SELECT * FROM users WHERE email = ? AND status != 'deleted'").get(email) as UserRow | undefined;
  if (user && !user.email_verified) {
    const token = generateToken(24);
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    db.prepare(
      `INSERT INTO email_tokens (id, user_id, token_hash, type, expires_at, created_at) VALUES (?, ?, ?, 'verification', ?, ?)`
    ).run(crypto.randomUUID(), user.id, hashToken(token), expires.toISOString(), new Date().toISOString());
    const link = `${env.siteUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const result = await sendVerificationEmail(email, link);
    return ok({ devLink: env.exposeDevLinks || result.channel === "outbox" ? link : undefined }, "Verification email sent.");
  }
  return ok({}, "If the account exists and is unverified, a new link has been sent.");
}

async function handleMe() {
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "You are not logged in.");
  return ok(publicPayload(session.user));
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (action === "me") return handleMe();
  return fail(404, "NOT_FOUND", "Unknown auth action.");
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  switch (action) {
    case "register":
      return handleRegister(req);
    case "login":
      return handleLogin(req);
    case "logout":
      return handleLogout();
    case "forgot-password":
      return handleForgotPassword(req);
    case "reset-password":
      return handleResetPassword(req);
    case "verify-email":
      return handleVerifyEmail(req);
    case "resend-verification":
      return handleResendVerification(req);
    default:
      return fail(404, "NOT_FOUND", "Unknown auth action.");
  }
}
