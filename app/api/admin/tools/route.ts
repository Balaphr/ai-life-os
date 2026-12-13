import { type NextRequest } from "next/server";
import { created, fail, ok, readJson, assertMutationAllowed, enforceRateLimit } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getDbTools } from "@/lib/tools/service";
import { adminToolCreateSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";

async function requireAdmin() {
  const session = await getSessionUser();
  if (!session) return { error: fail(401, "UNAUTHENTICATED", "Please log in."), session: null };
  if (session.user.role !== "admin") return { error: fail(403, "FORBIDDEN", "Administrator access required."), session: null };
  return { error: null, session };
}

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  const db = getDb();
  const tools = getDbTools();
  const usage = db
    .prepare("SELECT tool_id, COUNT(*) AS operations FROM usage_logs GROUP BY tool_id")
    .all() as { tool_id: string; operations: number }[];
  const usageMap = new Map(usage.map((row) => [row.tool_id, row.operations]));
  return ok({ tools: tools.map((tool) => ({ ...tool, operations: usageMap.get(tool.id) || 0 })) });
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireAdmin();
  if (error) return error;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, "admin:tools", 30, 60);
  if (limiter) return limiter;
  const body = await readJson(req);
  const parsed = adminToolCreateSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", parsed.error.issues[0]?.message || "Invalid tool data.");
  const db = getDb();
  const existing = db.prepare("SELECT id FROM tools WHERE slug = ?").get(parsed.data.slug);
  if (existing) return fail(409, "SLUG_TAKEN", "A tool with that slug already exists.");
  const category = db.prepare("SELECT id FROM categories WHERE id = ?").get(parsed.data.categoryId);
  if (!category) return fail(400, "INVALID_INPUT", "Please choose a valid category.");
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO tools (id, slug, name, category_id, description, enabled, premium_only, config_json, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, '{}', ?, ?)`
  ).run(
    id,
    parsed.data.slug,
    parsed.data.name,
    parsed.data.categoryId,
    parsed.data.description,
    parsed.data.enabled ? 1 : 0,
    parsed.data.premiumOnly ? 1 : 0,
    parsed.data.sortOrder,
    new Date().toISOString()
  );
  audit(session!.user.id, "admin.tool_create", "tool", id, { slug: parsed.data.slug });
  return created({ id, slug: parsed.data.slug }, "Tool created.");
}
