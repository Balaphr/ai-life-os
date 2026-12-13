import { type NextRequest } from "next/server";
import { fail, ok, readJson, assertMutationAllowed, enforceRateLimit } from "@/lib/api";
import { getSessionUser } from "@/lib/session";
import { handleDemoCheckout } from "@/lib/billing";

export async function POST(req: NextRequest) {
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, "billing:demo", 20, 60);
  if (limiter) return limiter;
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Please log in to start a subscription.");
  const body = await readJson(req);
  const planSlug = typeof body?.planSlug === "string" ? body.planSlug : "";
  if (!planSlug) return fail(400, "INVALID_INPUT", "Please choose a plan.");
  try {
    const subscription = await handleDemoCheckout(session.user.id, planSlug);
    return ok({ subscription, mode: "demo" }, `${planSlug} plan activated (demo billing).`);
  } catch (error) {
    return fail(400, "INVALID_PLAN", error instanceof Error ? error.message : "Could not activate plan.");
  }
}
