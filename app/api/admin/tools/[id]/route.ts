import { type NextRequest } from "next/server";
import { fail, ok, readJson, assertMutationAllowed, enforceRateLimit } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getDbToolById } from "@/lib/tools/service";
import { adminToolUpdateSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";

async function requireAdmin() {
  const session = await getSessionUser();
  if (!session) return { error: fail(401, "UNAUTHENTICATED", "Please log in."), session: null };
  if (session.user.role !== "admin") return { error: fail(403, "FORBIDDEN", "Administrator access required."), session: null };
  return { error: null, session };
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, "admin:tool-update", 60, 60);
  if (limiter) return limiter;
  const body = await readJson(req);
  const parsed = adminToolUpdateSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", parsed.error.issues[0]?.message || "Invalid tool data.");
  const db = getDb();
  const existing = getDbToolById(id);
  if (!existing) return fail(404, "NOT_FOUND", "Tool not found.");
  if (parsed.data.categoryId) {
    const category = db.prepare("SELECT id FROM categories WHERE id = ?").get(parsed.data.categoryId);
    if (!category) return fail(400, "INVALID_INPUT", "Please choose a valid category.");
  }
  db.prepare(
    `UPDATE tools SET
       name = COALESCE(?, name),
       category_id = COALESCE(?, category_id),
       description = COALESCE(?, description),
       premium_only = COALESCE(?, premium_only),
       enabled = COALESCE(?, enabled),
       sort_order = COALESCE(?, sort_order)
     WHERE id = ?`
  ).run(
    parsed.data.name ?? null,
    parsed.data.categoryId ?? null,
    parsed.data.description ?? null,
    parsed.data.premiumOnly === undefined ? null : parsed.data.premiumOnly ? 1 : 0,
    parsed.data.enabled === undefined ? null : parsed.data.enabled ? 1 : 0,
    parsed.data.sortOrder ?? null,
    id
  );
  audit(session!.user.id, "admin.tool_update", "tool", id, parsed.data);
  return ok({ tool: getDbToolById(id) }, "Tool updated.");
}
