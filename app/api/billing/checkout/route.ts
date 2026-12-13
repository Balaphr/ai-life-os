import { type NextRequest } from "next/server";
import { fail, ok, readJson, assertMutationAllowed, enforceRateLimit } from "@/lib/api";
import { getSessionUser } from "@/lib/session";
import { createCheckout } from "@/lib/billing";

export async function POST(req: NextRequest) {
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, "billing:checkout", 20, 60);
  if (limiter) return limiter;
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Please log in to start a subscription.");
  const body = await readJson(req);
  const planSlug = typeof body?.planSlug === "string" ? body.planSlug : "";
  if (!planSlug) return fail(400, "INVALID_INPUT", "Please choose a plan.");
  const result = await createCheckout(session.user.id, planSlug);
  if (!result.url && result.message === "Invalid plan.") {
    return fail(400, "INVALID_PLAN", "Please choose a valid plan.");
  }
  return ok(result);
}
