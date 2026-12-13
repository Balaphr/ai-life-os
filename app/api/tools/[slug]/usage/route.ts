import { type NextRequest } from "next/server";
import { fail, ok, readJson, enforceRateLimit, assertMutationAllowed } from "@/lib/api";
import { getDbToolBySlug } from "@/lib/tools/service";
import { getSessionUser } from "@/lib/session";
import { getEntitlement, planBadge } from "@/lib/plans";
import { checkUsage, getUsageCounts, logUsage } from "@/lib/usage";

function planPayload(slug: string, name: string, badge: string, rank: number) {
  return { slug, name, badge, rank };
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getDbToolBySlug(slug);
  if (!tool) return fail(404, "NOT_FOUND", "Tool not found.");
  const session = await getSessionUser();
  const entitlement = getEntitlement(session?.user.id ?? null);
  const counts = session ? getUsageCounts(session.user.id) : { daily: 0, monthly: 0 };
  return ok({
    plan: planPayload(entitlement.plan.slug, entitlement.plan.name, planBadge(entitlement), entitlement.rank),
    limits: entitlement.limits,
    usage: counts,
    tool: { id: tool.id, slug: tool.slug, name: tool.name },
  });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, `usage:${slug}`, 120, 60);
  if (limiter) return limiter;

  const tool = getDbToolBySlug(slug);
  if (!tool) return fail(404, "NOT_FOUND", "Tool not found.");
  const body = await readJson(req);
  const action = typeof body?.action === "string" ? body.action.slice(0, 60) : "process";
  const units = Math.max(1, Math.min(1000, Number(body?.units) || 1));
  const metadata = body?.metadata && typeof body.metadata === "object" ? (body.metadata as Record<string, unknown>) : {};

  const session = await getSessionUser();
  if (!session) {
    // Guests are not quota-tracked; browser-side limits still apply.
    return ok({ check: null, plan: planPayload("free", "Free", "Free", 0) });
  }

  const entitlement = getEntitlement(session.user.id);
  const check = checkUsage(session.user.id, entitlement);
  if (!check.allowed) {
    logUsage({ userId: session.user.id, toolId: tool.id, action, unitsUsed: units, status: "rejected", metadata });
    return fail(402, "USAGE_LIMIT", check.reason || "Usage limit reached.", { check });
  }
  logUsage({ userId: session.user.id, toolId: tool.id, action, unitsUsed: units, status: "success", metadata });
  const after = checkUsage(session.user.id, entitlement);
  return ok({ check: after, plan: planPayload(entitlement.plan.slug, entitlement.plan.name, planBadge(entitlement), entitlement.rank) });
}
