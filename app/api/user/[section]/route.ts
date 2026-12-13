import { type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { fail, ok, readJson, enforceRateLimit, assertMutationAllowed } from "@/lib/api";
import { getSessionUser, destroyAllUserSessions, toPublicUser } from "@/lib/session";
import { getEntitlement, planBadge, getPlanById } from "@/lib/plans";
import { getUsageCounts, getUserHistory, logUsage } from "@/lib/usage";
import { hashPassword, verifyPassword, generateToken } from "@/lib/password";
import { sendVerificationEmail } from "@/lib/email";
import { audit } from "@/lib/audit";
import { getDbTools } from "@/lib/tools/service";
import { passwordChangeSchema, profileUpdateSchema } from "@/lib/validation";
import { createHash } from "node:crypto";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function requireUser() {
  const session = await getSessionUser();
  if (!session) return { error: fail(401, "UNAUTHENTICATED", "You must be logged in.") };
  if (session.user.status !== "active") return { error: fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.") };
  return { session };
}

async function handleProfileGet(session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const entitlement = getEntitlement(session.user.id);
  const counts = getUsageCounts(session.user.id);
  return ok({
    user: toPublicUser(session.user),
    plan: { slug: entitlement.plan.slug, name: entitlement.plan.name, badge: planBadge(entitlement) },
    limits: entitlement.limits,
    usage: counts,
    subscription: entitlement.subscription,
  });
}

async function handleProfilePatch(req: NextRequest, session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const body = await readJson(req);
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", parsed.error.issues[0]?.message || "Invalid profile data.");
  const db = getDb();
  const email = parsed.data.email?.toLowerCase();
  if (email && email !== session.user.email) {
    const taken = db.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(email, session.user.id);
    if (taken) return fail(409, "EMAIL_TAKEN", "That email address is already in use.");
    db.prepare("UPDATE users SET full_name = ?, email = ?, email_verified = 0, updated_at = ? WHERE id = ?").run(
      parsed.data.fullName,
      email,
      new Date().toISOString(),
      session.user.id
    );
    const token = generateToken(24);
    db.prepare(
      `INSERT INTO email_tokens (id, user_id, token_hash, type, expires_at, created_at) VALUES (?, ?, ?, 'verification', ?, ?)`
    ).run(crypto.randomUUID(), session.user.id, hashToken(token), new Date(Date.now() + 24 * 3600 * 1000).toISOString(), new Date().toISOString());
    await sendVerificationEmail(email, `${env.siteUrl}/verify-email?token=${encodeURIComponent(token)}`);
    audit(session.user.id, "user.profile_email_changed", "user", session.user.id, { email });
    return ok({ user: toPublicUser({ ...session.user, full_name: parsed.data.fullName, email, email_verified: 0 }) }, "Profile updated. Please verify your new email address.");
  }
  db.prepare("UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?").run(parsed.data.fullName, new Date().toISOString(), session.user.id);
  audit(session.user.id, "user.profile_updated", "user", session.user.id, {});
  return ok({ user: toPublicUser({ ...session.user, full_name: parsed.data.fullName }) }, "Profile updated.");
}

async function handleUsage(session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const db = getDb();
  const counts = getUsageCounts(session.user.id);
  const perTool = db
    .prepare(
      `SELECT t.slug, t.name, COUNT(*) AS operations, SUM(u.units_used) AS units
       FROM usage_logs u LEFT JOIN tools t ON t.id = u.tool_id
       WHERE u.user_id = ? GROUP BY u.tool_id ORDER BY operations DESC LIMIT 12`
    )
    .all(session.user.id);
  const recent = db
    .prepare(
      `SELECT u.id, u.action, u.units_used, u.processing_status, u.created_at, t.slug AS tool_slug, t.name AS tool_name
       FROM usage_logs u LEFT JOIN tools t ON t.id = u.tool_id
       WHERE u.user_id = ? ORDER BY u.created_at DESC LIMIT 10`
    )
    .all(session.user.id);
  return ok({ counts, perTool, recent });
}

async function handleHistory(session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const rows = getUserHistory(session.user.id, 100);
  const tools = new Map(getDbTools().map((tool) => [tool.id, tool]));
  const history = rows.map((row) => {
    const tool = row.tool_id ? tools.get(row.tool_id) : null;
    let metadata: Record<string, unknown> = {};
    try {
      metadata = JSON.parse(row.metadata_json || "{}");
    } catch {
      metadata = {};
    }
    return {
      id: row.id,
      action: row.action,
      unitsUsed: row.units_used,
      status: row.processing_status,
      createdAt: row.created_at,
      tool: tool ? { slug: tool.slug, name: tool.name } : null,
      metadata,
    };
  });
  return ok({ history, count: history.length });
}

async function handleSubscription(session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const db = getDb();
  const entitlement = getEntitlement(session.user.id);
  const subscriptions = db
    .prepare("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC")
    .all(session.user.id) as { plan_id: string }[];
  const withPlans = subscriptions.map((subscription) => ({
    ...subscription,
    plan: getPlanById(subscription.plan_id) || null,
  }));
  return ok({ entitlement, subscriptions: withPlans, events: [] });
}

async function handleSavedToolsGet(session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT s.id AS saved_id, t.* FROM saved_tools s JOIN tools t ON t.id = s.tool_id
       WHERE s.user_id = ? ORDER BY s.created_at DESC`
    )
    .all(session.user.id) as { saved_id: string; tool_id: string }[];
  const tools = getDbTools();
  const byId = new Map(tools.map((tool) => [tool.id, tool]));
  const saved = rows
    .map((row) => ({ savedId: row.saved_id, tool: byId.get(row.tool_id) }))
    .filter((item): item is { savedId: string; tool: (typeof tools)[number] } => Boolean(item.tool));
  return ok({ saved });
}

async function handleSavedToolsPost(req: NextRequest, session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const body = await readJson(req);
  const toolId = typeof body?.toolId === "string" ? body.toolId : "";
  const db = getDb();
  const tool = db.prepare("SELECT id FROM tools WHERE id = ?").get(toolId);
  if (!tool) return fail(404, "NOT_FOUND", "Tool not found.");
  const existing = db.prepare("SELECT id FROM saved_tools WHERE user_id = ? AND tool_id = ?").get(session.user.id, toolId) as
    | { id: string }
    | undefined;
  if (existing) {
    db.prepare("DELETE FROM saved_tools WHERE id = ?").run(existing.id);
    return ok({ saved: false }, "Removed from saved tools.");
  }
  db.prepare("INSERT INTO saved_tools (id, user_id, tool_id, created_at) VALUES (?, ?, ?, ?)").run(
    crypto.randomUUID(),
    session.user.id,
    toolId,
    new Date().toISOString()
  );
  return ok({ saved: true }, "Tool saved.");
}

async function handleAccountDelete(req: NextRequest, session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const body = await readJson(req);
  const password = typeof body?.password === "string" ? body.password : "";
  if (!verifyPassword(password, session.user.password_hash)) {
    return fail(401, "INVALID_PASSWORD", "The password you entered is incorrect.");
  }
  const db = getDb();
  db.prepare("UPDATE users SET status = 'deleted', password_hash = ?, full_name = 'Deleted User', updated_at = ? WHERE id = ?").run(
    hashPassword(generateToken(32)),
    new Date().toISOString(),
    session.user.id
  );
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(session.user.id);
  audit(session.user.id, "user.account_deleted", "user", session.user.id, {});
  return ok({}, "Your account has been deleted.");
}

async function handlePasswordChange(req: NextRequest, session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const body = await readJson(req);
  const parsed = passwordChangeSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", parsed.error.issues[0]?.message || "Invalid password data.");
  if (!verifyPassword(parsed.data.currentPassword, session.user.password_hash)) {
    return fail(401, "INVALID_PASSWORD", "Your current password is incorrect.");
  }
  getDb().prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(
    hashPassword(parsed.data.newPassword),
    new Date().toISOString(),
    session.user.id
  );
  await destroyAllUserSessions(session.user.id, session.token);
  audit(session.user.id, "user.password_changed", "user", session.user.id, {});
  return ok({}, "Password updated. Other sessions were signed out.");
}

async function handleSecurityGet(session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  const db = getDb();
  const sessions = db
    .prepare("SELECT id, ip, user_agent, created_at, expires_at FROM sessions WHERE user_id = ? ORDER BY created_at DESC")
    .all(session.user.id) as { id: string; ip: string | null; user_agent: string | null; created_at: string; expires_at: string }[];
  return ok({
    sessions: sessions.map((row) => ({ ...row, current: row.id === session.session.id })),
  });
}

async function handleSecurityDelete(session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) {
  await destroyAllUserSessions(session.user.id, session.token);
  return ok({}, "Other sessions were signed out.");
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const { session, error } = await requireUser();
  if (error) return error;
  switch (section) {
    case "profile":
      return handleProfileGet(session);
    case "usage":
      return handleUsage(session);
    case "history":
      return handleHistory(session);
    case "subscription":
      return handleSubscription(session);
    case "saved-tools":
      return handleSavedToolsGet(session);
    case "security":
      return handleSecurityGet(session);
    default:
      return fail(404, "NOT_FOUND", "Unknown user endpoint.");
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const { session, error } = await requireUser();
  if (error) return error;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  if (section === "profile") return handleProfilePatch(req, session);
  return fail(404, "NOT_FOUND", "Unknown user endpoint.");
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const { session, error } = await requireUser();
  if (error) return error;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, `user:${section}`, 60, 60);
  if (limiter) return limiter;
  if (section === "saved-tools") return handleSavedToolsPost(req, session);
  if (section === "password") return handlePasswordChange(req, session);
  return fail(404, "NOT_FOUND", "Unknown user endpoint.");
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const { session, error } = await requireUser();
  if (error) return error;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  if (section === "account") return handleAccountDelete(req, session);
  if (section === "security") return handleSecurityDelete(session);
  return fail(404, "NOT_FOUND", "Unknown user endpoint.");
}
