import { type NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Please log in.");
  if (session.user.role !== "admin") return fail(403, "FORBIDDEN", "Administrator access required.");

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const limit = Math.min(100, Number(url.searchParams.get("limit")) || 50);
  const db = getDb();

  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.role, u.status, u.email_verified, u.created_at, u.last_login_at,
              s.status AS subscription_status, p.slug AS plan_slug, p.name AS plan_name
       FROM users u
       LEFT JOIN subscriptions s ON s.id = (
         SELECT id FROM subscriptions WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1
       )
       LEFT JOIN plans p ON p.id = s.plan_id
       WHERE u.status != 'deleted'
       ORDER BY u.created_at DESC
       LIMIT 500`
    )
    .all() as Record<string, unknown>[];

  const filtered = q
    ? rows.filter((row) => String(row.email).toLowerCase().includes(q) || String(row.full_name).toLowerCase().includes(q))
    : rows;

  return ok({ users: filtered.slice(0, limit), total: filtered.length });
}
