import { type NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { processStripeEvent } from "@/lib/billing";
import { isStripeConfigured } from "@/lib/env";

export async function POST(req: NextRequest) {
  if (!isStripeConfigured()) {
    return fail(503, "NOT_CONFIGURED", "Stripe is not configured.");
  }
  const signature = req.headers.get("stripe-signature") || "";
  if (!signature) return fail(400, "MISSING_SIGNATURE", "Missing Stripe signature.");
  const rawBody = await req.text();
  const result = await processStripeEvent(rawBody, signature);
  if (result.status === "failed") return fail(400, "WEBHOOK_ERROR", result.message);
  return ok({ status: result.status }, result.message);
}
