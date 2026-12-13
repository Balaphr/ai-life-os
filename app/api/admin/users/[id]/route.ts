import { type NextRequest } from "next/server";
import { fail, ok, readJson, assertMutationAllowed } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { adminStatusSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { toPublicUser } from "@/lib/session";

async function requireAdmin() {
  const session = await getSessionUser();
  if (!session) return { error: fail(401, "UNAUTHENTICATED", "Please log in."), session: null };
  if (session.user.role !== "admin") return { error: fail(403, "FORBIDDEN", "Administrator access required."), session: null };
  return { error: null, session };
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!user) return fail(404, "NOT_FOUND", "User not found.");
  const subscriptions = db.prepare("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC").all(id);
  const usage = db.prepare("SELECT COUNT(*) AS c FROM usage_logs WHERE user_id = ?").get(id) as { c: number };
  const saved = db.prepare("SELECT COUNT(*) AS c FROM saved_tools WHERE user_id = ?").get(id) as { c: number };
  return ok({ user: toPublicUser(user as never), subscriptions, usage: usage.c, savedTools: saved.c });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const body = await readJson(req);
  const parsed = adminStatusSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", parsed.error.issues[0]?.message || "Invalid status.");
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as { id: string; status: string } | undefined;
  if (!user) return fail(404, "NOT_FOUND", "User not found.");
  if (user.id === session!.user.id) return fail(400, "INVALID_INPUT", "You cannot change your own account status.");
  db.prepare("UPDATE users SET status = ?, updated_at = ? WHERE id = ?").run(parsed.data.status, new Date().toISOString(), id);
  audit(session!.user.id, "admin.user_status", "user", id, { status: parsed.data.status, reason: parsed.data.reason });
  return ok({ user: { id, status: parsed.data.status } }, "Account status updated.");
}
