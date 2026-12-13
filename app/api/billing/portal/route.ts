import { type NextRequest } from "next/server";
import { fail, ok, assertMutationAllowed, enforceRateLimit } from "@/lib/api";
import { getSessionUser } from "@/lib/session";
import { createPortalSession } from "@/lib/billing";
import { isStripeConfigured } from "@/lib/env";

export async function POST(req: NextRequest) {
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, "billing:portal", 20, 60);
  if (limiter) return limiter;
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Please log in.");
  if (!isStripeConfigured()) {
    return fail(400, "NOT_CONFIGURED", "Stripe is not configured, so there is no customer portal. Manage your plan from the dashboard.");
  }
  const url = await createPortalSession(session.user.id);
  if (!url) return fail(400, "NO_PORTAL", "No billing customer record was found for this account.");
  return ok({ url });
}
