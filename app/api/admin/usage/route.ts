import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Please log in.");
  if (session.user.role !== "admin") return fail(403, "FORBIDDEN", "Administrator access required.");
  const db = getDb();
  const byTool = db
    .prepare(
      `SELECT t.slug, t.name, COUNT(*) AS operations, SUM(u.units_used) AS units,
              SUM(CASE WHEN u.processing_status = 'error' THEN 1 ELSE 0 END) AS errors
       FROM usage_logs u LEFT JOIN tools t ON t.id = u.tool_id
       GROUP BY u.tool_id ORDER BY operations DESC`
    )
    .all();
  const byDay = db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS operations
       FROM usage_logs WHERE created_at >= date('now', '-14 days')
       GROUP BY day ORDER BY day`
    )
    .all();
  const byPlan = db
    .prepare(
      `SELECT p.name AS plan, COUNT(*) AS operations
       FROM usage_logs u
       JOIN users usr ON usr.id = u.user_id
       LEFT JOIN subscriptions s ON s.user_id = usr.id AND s.status IN ('active','trialing')
       LEFT JOIN plans p ON p.id = s.plan_id
       GROUP BY p.name`
    )
    .all();
  return ok({ byTool, byDay, byPlan });
}
