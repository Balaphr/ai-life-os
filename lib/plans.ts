import { getDb } from "./db";
import type { Entitlement, PlanLimits, PlanRow, SubscriptionRow } from "./types";

export const PLAN_RANK: Record<string, number> = {
  free: 0,
  starter: 1,
  pro: 2,
  business: 3,
  agency: 4,
};

export const DEFAULT_LIMITS: PlanLimits = {
  max_file_mb: 10,
  daily_operations: 20,
  monthly_operations: 200,
  batch_files: 2,
  history_days: 7,
  api_access: false,
  priority_queue: false,
  saved_workflows: false,
};

export function parseLimits(raw: string | null | undefined): PlanLimits {
  try {
    const parsed = JSON.parse(raw || "{}");
    return { ...DEFAULT_LIMITS, ...parsed };
  } catch {
    return { ...DEFAULT_LIMITS };
  }
}

export function rankOf(slug: string | null | undefined): number {
  return slug ? PLAN_RANK[slug] ?? 0 : 0;
}

export function getPlans(): PlanRow[] {
  return getDb().prepare("SELECT * FROM plans WHERE active = 1 ORDER BY sort_order").all() as PlanRow[];
}

export function getPlanBySlug(slug: string): PlanRow | null {
  return (getDb().prepare("SELECT * FROM plans WHERE slug = ? AND active = 1").get(slug) as PlanRow) || null;
}

export function getPlanById(id: string): PlanRow | null {
  return (getDb().prepare("SELECT * FROM plans WHERE id = ?").get(id) as PlanRow) || null;
}

export function getUserSubscription(userId: string): SubscriptionRow | null {
  return (
    (getDb()
      .prepare(
        `SELECT * FROM subscriptions
         WHERE user_id = ? AND status IN ('active','trialing','past_due')
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(userId) as SubscriptionRow) || null
  );
}

export function getAllUserSubscriptions(userId: string): SubscriptionRow[] {
  return getDb()
    .prepare("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as SubscriptionRow[];
}

export function getEntitlement(userId: string | null): Entitlement {
  const db = getDb();
  if (!userId) {
    const free = db.prepare("SELECT * FROM plans WHERE slug = 'free'").get() as PlanRow;
    return { plan: free, limits: parseLimits(free?.limits_json), subscription: null, rank: 0, isPaid: false };
  }
  const subscription = getUserSubscription(userId);
  const plan = subscription ? getPlanById(subscription.plan_id) : null;
  const fallback = db.prepare("SELECT * FROM plans WHERE slug = 'free'").get() as PlanRow;
  const effective = plan || fallback;
  const isPaid = Boolean(subscription && (subscription.status === "active" || subscription.status === "trialing"));
  return {
    plan: effective,
    limits: parseLimits(effective?.limits_json),
    subscription: subscription || null,
    rank: rankOf(effective?.slug),
    isPaid,
  };
}

export function canAccessTool(
  entitlement: Entitlement,
  tool: { premium_only: number | boolean; enabled?: number | boolean }
): { allowed: boolean; reason?: string } {
  if (tool.enabled === false || tool.enabled === 0) {
    return { allowed: false, reason: "This tool is currently disabled." };
  }
  if (tool.premium_only && entitlement.rank < 1) {
    return { allowed: false, reason: "This tool requires a paid plan." };
  }
  return { allowed: true };
}

export function formatPrice(cents: number, currency = "usd"): string {
  const value = (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
  return `$${value} ${currency.toUpperCase()}`;
}

export function planBadge(entitlement: Entitlement): string {
  return entitlement.isPaid ? entitlement.plan.name : "Free";
}
