import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

async function requireAdmin() {
  const session = await getSessionUser();
  if (!session) return { error: fail(401, "UNAUTHENTICATED", "Please log in.") };
  if (session.user.role !== "admin") return { error: fail(403, "FORBIDDEN", "Administrator access required.") };
  return { session };
}

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  const db = getDb();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();

  const totalUsers = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE status != 'deleted'").get() as { c: number }).c;
  const newUsers = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE created_at >= ?").get(thirtyDaysAgo) as { c: number }).c;
  const activeSubscriptions = (
    db.prepare("SELECT COUNT(*) AS c FROM subscriptions WHERE status IN ('active','trialing')").get() as { c: number }
  ).c;
  const paidUsers = (
    db.prepare("SELECT COUNT(DISTINCT user_id) AS c FROM subscriptions WHERE status IN ('active','trialing')").get() as { c: number }
  ).c;
  const mrr =
    (
      db
        .prepare(
          `SELECT COALESCE(SUM(p.monthly_price_cents),0) AS total FROM subscriptions s
           JOIN plans p ON p.id = s.plan_id WHERE s.status IN ('active','trialing')`
        )
        .get() as { total: number }
    ).total / 100;
  const toolUsage = (db.prepare("SELECT COUNT(*) AS c FROM usage_logs WHERE created_at >= ?").get(thirtyDaysAgo) as { c: number }).c;
  const failedPayments = (
    db.prepare("SELECT COUNT(*) AS c FROM payment_events WHERE processing_status = 'failed'").get() as { c: number }
  ).c;
  const pastDue = (db.prepare("SELECT COUNT(*) AS c FROM subscriptions WHERE status = 'past_due'").get() as { c: number }).c;
  const enabledTools = (db.prepare("SELECT COUNT(*) AS c FROM tools WHERE enabled = 1").get() as { c: number }).c;

  const recentUsers = db
    .prepare("SELECT id, email, full_name, status, created_at FROM users WHERE status != 'deleted' ORDER BY created_at DESC LIMIT 8")
    .all();
  const recentUsage = db
    .prepare("SELECT t.name, COUNT(*) AS operations FROM usage_logs u JOIN tools t ON t.id = u.tool_id GROUP BY u.tool_id ORDER BY operations DESC LIMIT 8")
    .all();

  return ok({
    totals: { totalUsers, newUsers, activeSubscriptions, paidUsers, freeUsers: Math.max(0, totalUsers - paidUsers), mrr, toolUsage, failedPayments, pastDue, enabledTools },
    recentUsers,
    topTools: recentUsage,
  });
}
