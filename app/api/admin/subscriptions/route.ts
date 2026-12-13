import { type NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getPlanById } from "@/lib/plans";

export async function GET(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Please log in.");
  if (session.user.role !== "admin") return fail(403, "FORBIDDEN", "Administrator access required.");
  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "";
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT s.*, u.email, u.full_name FROM subscriptions s
       JOIN users u ON u.id = s.user_id
       ORDER BY s.created_at DESC LIMIT 200`
    )
    .all() as Record<string, unknown>[];
  const filtered = status ? rows.filter((row) => row.status === status) : rows;
  return ok({
    subscriptions: filtered.map((row) => ({ ...row, plan: getPlanById(String(row.plan_id)) })),
    statuses: ["active", "trialing", "past_due", "canceled", "incomplete", "inactive"],
  });
}
