import { type NextRequest } from "next/server";
import { fail, ok, readJson, assertMutationAllowed } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getEntitlement, getPlanById, getPlans, planBadge } from "@/lib/plans";
import { cancelSubscription } from "@/lib/billing";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Please log in.");
  const entitlement = getEntitlement(session.user.id);
  const subscriptions = (
    getDb().prepare("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC").all(session.user.id) as {
      plan_id: string;
    }[]
  ).map((subscription) => ({ ...subscription, plan: getPlanById(subscription.plan_id) }));
  return ok({
    plan: { slug: entitlement.plan.slug, name: entitlement.plan.name, badge: planBadge(entitlement) },
    limits: entitlement.limits,
    subscription: entitlement.subscription,
    subscriptions,
    plans: getPlans(),
  });
}

export async function DELETE(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Please log in.");
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const body = await readJson(req);
  const atPeriodEnd = body?.atPeriodEnd !== false;
  const subscription = await cancelSubscription(session.user.id, atPeriodEnd);
  if (!subscription) return fail(404, "NOT_FOUND", "No subscription found.");
  return ok({ subscription }, atPeriodEnd ? "Cancellation scheduled for the end of the billing period." : "Subscription canceled.");
}
