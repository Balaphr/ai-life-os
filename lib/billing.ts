import Stripe from "stripe";
import { getDb } from "./db";
import { env, isStripeConfigured } from "./env";
import { getPlanBySlug } from "./plans";
import { audit } from "./audit";
import type { SubscriptionRow } from "./types";

export function getStripe(): Stripe | null {
  if (!isStripeConfigured()) return null;
  return new Stripe(env.stripeSecretKey);
}

export function planSlugForPrice(priceId: string | null | undefined): string | null {
  if (!priceId) return null;
  const map = env.stripePrices as Record<string, string>;
  for (const [slug, id] of Object.entries(map)) {
    if (id && id === priceId) return slug;
  }
  return null;
}

export interface CheckoutResult {
  mode: "stripe" | "demo";
  url: string | null;
  message: string;
}

export async function createCheckout(
  userId: string,
  planSlug: string
): Promise<CheckoutResult> {
  const plan = getPlanBySlug(planSlug);
  if (!plan || plan.slug === "free") {
    return { mode: "demo", url: null, message: "Invalid plan." };
  }
  const stripe = getStripe();
  if (!stripe) {
    const url = `/checkout/demo?plan=${encodeURIComponent(plan.slug)}`;
    return { mode: "demo", url, message: "Demo billing is enabled. Complete the checkout page to activate the plan." };
  }

  const db = getDb();
  let customerId: string | null = null;
  const existing = db
    .prepare("SELECT provider_customer_id FROM subscriptions WHERE user_id = ? AND provider_customer_id IS NOT NULL ORDER BY created_at DESC LIMIT 1")
    .get(userId) as { provider_customer_id: string | null } | undefined;
  if (existing?.provider_customer_id) customerId = existing.provider_customer_id;

  const priceId = (env.stripePrices as Record<string, string>)[plan.slug];
  if (!priceId) {
    return { mode: "demo", url: null, message: `No Stripe price is configured for the ${plan.name} plan.` };
  }

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${env.siteUrl}/dashboard?checkout=success`,
    cancel_url: `${env.siteUrl}/pricing?checkout=canceled`,
    client_reference_id: userId,
    ...(customerId ? { customer: customerId } : {}),
    metadata: { plan_slug: plan.slug, user_id: userId },
    subscription_data: { metadata: { plan_slug: plan.slug, user_id: userId } },
  });

  return { mode: "stripe", url: session.url, message: "Redirect to Stripe Checkout to complete payment." };
}

export function activatePlan(
  userId: string,
  planSlug: string,
  provider: string,
  providerSubscriptionId?: string | null,
  providerCustomerId?: string | null,
  status: SubscriptionRow["status"] = "active"
): SubscriptionRow {
  const db = getDb();
  const plan = getPlanBySlug(planSlug);
  if (!plan) throw new Error(`Unknown plan: ${planSlug}`);
  const now = new Date();
  const end = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const existing = db
    .prepare("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1")
    .get(userId) as SubscriptionRow | undefined;

  let row: SubscriptionRow;
  if (existing) {
    db.prepare(
      `UPDATE subscriptions SET plan_id = ?, provider = ?, provider_subscription_id = ?, provider_customer_id = ?,
       status = ?, current_period_start = ?, current_period_end = ?, cancel_at_period_end = 0, updated_at = ?
       WHERE id = ?`
    ).run(
      plan.id,
      provider,
      providerSubscriptionId ?? existing.provider_subscription_id,
      providerCustomerId ?? existing.provider_customer_id,
      status,
      now.toISOString(),
      end.toISOString(),
      now.toISOString(),
      existing.id
    );
    row = db.prepare("SELECT * FROM subscriptions WHERE id = ?").get(existing.id) as SubscriptionRow;
  } else {
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO subscriptions (id, user_id, plan_id, provider, provider_subscription_id, provider_customer_id, status, current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      userId,
      plan.id,
      provider,
      providerSubscriptionId ?? null,
      providerCustomerId ?? null,
      status,
      now.toISOString(),
      end.toISOString(),
      now.toISOString(),
      now.toISOString()
    );
    row = db.prepare("SELECT * FROM subscriptions WHERE id = ?").get(id) as SubscriptionRow;
  }
  audit(userId, "subscription.activate", "subscription", row.id, { plan: planSlug, provider, status });
  return row;
}

export async function handleDemoCheckout(userId: string, planSlug: string): Promise<SubscriptionRow> {
  const plan = getPlanBySlug(planSlug);
  if (!plan) throw new Error(`Unknown plan: ${planSlug}`);
  return activatePlan(userId, plan.slug, "demo", `demo_sub_${crypto.randomUUID()}`, `demo_cus_${crypto.randomUUID()}`, "active");
}

export async function createPortalSession(userId: string): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  const db = getDb();
  const sub = db
    .prepare("SELECT provider_customer_id FROM subscriptions WHERE user_id = ? AND provider_customer_id IS NOT NULL ORDER BY created_at DESC LIMIT 1")
    .get(userId) as { provider_customer_id: string | null } | undefined;
  if (!sub?.provider_customer_id) return null;
  const session = await stripe.billingPortal.sessions.create({
    customer: sub.provider_customer_id,
    return_url: `${env.siteUrl}/dashboard`,
  });
  return session.url;
}

export async function cancelSubscription(userId: string, atPeriodEnd: boolean): Promise<SubscriptionRow | null> {
  const stripe = getStripe();
  const db = getDb();
  const sub = db.prepare("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1").get(userId) as
    | SubscriptionRow
    | undefined;
  if (!sub) return null;
  if (stripe && sub.provider_subscription_id) {
    await stripe.subscriptions.update(sub.provider_subscription_id, {
      cancel_at_period_end: atPeriodEnd,
    });
  }
  db.prepare("UPDATE subscriptions SET cancel_at_period_end = ?, updated_at = ? WHERE id = ?").run(
    atPeriodEnd ? 1 : 0,
    new Date().toISOString(),
    sub.id
  );
  audit(userId, atPeriodEnd ? "subscription.cancel_scheduled" : "subscription.canceled", "subscription", sub.id, {});
  return db.prepare("SELECT * FROM subscriptions WHERE id = ?").get(sub.id) as SubscriptionRow;
}

// --- Webhook processing -----------------------------------------------------

interface StripeEventContext {
  type: string;
  id: string;
  data: { object: Stripe.Subscription | Stripe.Checkout.Session | Stripe.Invoice | Record<string, unknown> };
}

export async function processStripeEvent(rawBody: string, signature: string): Promise<{ status: string; message: string }> {
  const stripe = getStripe();
  if (!stripe || !env.stripeWebhookSecret) {
    return { status: "ignored", message: "Stripe is not configured." };
  }
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
  } catch (error) {
    return { status: "failed", message: error instanceof Error ? error.message : "Invalid signature" };
  }

  const db = getDb();
  const existing = db.prepare("SELECT id FROM payment_events WHERE provider_event_id = ?").get(event.id);
  if (existing) {
    return { status: "ignored", message: "Event already processed." };
  }

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO payment_events (id, provider_event_id, event_type, processing_status, created_at) VALUES (?, ?, ?, 'pending', ?)`
  ).run(id, event.id, event.type, new Date().toISOString());

  const ctx = event as unknown as StripeEventContext;
  try {
    await applyStripeEvent(ctx);
    db.prepare("UPDATE payment_events SET processing_status = 'processed', processed_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      id
    );
    return { status: "processed", message: `Processed ${event.type}` };
  } catch (error) {
    db.prepare("UPDATE payment_events SET processing_status = 'failed' WHERE id = ?").run(id);
    return { status: "failed", message: error instanceof Error ? error.message : "Processing error" };
  }
}

async function applyStripeEvent(ctx: StripeEventContext): Promise<void> {
  const object = ctx.data.object as Record<string, unknown>;
  const metadata = (object.metadata || {}) as Record<string, string>;
  const userId = metadata.user_id;
  const planSlug = metadata.plan_slug;

  if (ctx.type === "checkout.session.completed") {
    const session = object as unknown as Stripe.Checkout.Session;
    const subscriptionId =
      typeof session.subscription === "string" ? session.subscription : session.subscription?.id || null;
    const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id || null;
    const resolvedPlan = planSlug || (subscriptionId ? await planSlugForStripeSubscription(subscriptionId) : null);
    if (userId && resolvedPlan) {
      activatePlan(userId, resolvedPlan, "stripe", subscriptionId, customerId, "active");
    }
    return;
  }

  if (ctx.type === "customer.subscription.updated" || ctx.type === "customer.subscription.deleted") {
    const subscription = object as unknown as Stripe.Subscription;
    const priceId = subscription.items?.data?.[0]?.price?.id;
    const resolvedPlan = planSlug || planSlugForPrice(priceId);
    const statusMap: Record<string, SubscriptionRow["status"]> = {
      active: "active",
      trialing: "trialing",
      past_due: "past_due",
      incomplete: "incomplete",
      canceled: "canceled",
      unpaid: "past_due",
    };
    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM subscriptions WHERE provider_subscription_id = ? ORDER BY created_at DESC LIMIT 1")
      .get(subscription.id) as SubscriptionRow | undefined;
    const targetUserId = userId || existing?.user_id;
    if (targetUserId && resolvedPlan) {
      activatePlan(
        targetUserId,
        resolvedPlan,
        "stripe",
        subscription.id,
        typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id || null,
        statusMap[subscription.status] || "active"
      );
    }
    return;
  }

  if (ctx.type === "invoice.payment_failed") {
    const invoice = object as unknown as Record<string, unknown>;
    const subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : null;
    if (subscriptionId) {
      const db = getDb();
      const existing = db
        .prepare("SELECT * FROM subscriptions WHERE provider_subscription_id = ? ORDER BY created_at DESC LIMIT 1")
        .get(subscriptionId) as SubscriptionRow | undefined;
      if (existing) {
        db.prepare("UPDATE subscriptions SET status = 'past_due', updated_at = ? WHERE id = ?").run(
          new Date().toISOString(),
          existing.id
        );
        audit(existing.user_id, "subscription.payment_failed", "subscription", existing.id, { invoice: invoice.id });
      }
    }
    return;
  }

  if (ctx.type === "invoice.payment_succeeded") {
    const invoice = object as unknown as Record<string, unknown>;
    const subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : null;
    if (subscriptionId) {
      const db = getDb();
      const existing = db
        .prepare("SELECT * FROM subscriptions WHERE provider_subscription_id = ? ORDER BY created_at DESC LIMIT 1")
        .get(subscriptionId) as SubscriptionRow | undefined;
      if (existing && existing.status !== "active") {
        db.prepare("UPDATE subscriptions SET status = 'active', updated_at = ? WHERE id = ?").run(
          new Date().toISOString(),
          existing.id
        );
      }
    }
  }
}

async function planSlugForStripeSubscription(subscriptionId: string): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    return planSlugForPrice(subscription.items?.data?.[0]?.price?.id);
  } catch {
    return null;
  }
}
