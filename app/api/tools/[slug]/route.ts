import { fail, ok } from "@/lib/api";
import { getDbToolBySlug } from "@/lib/tools/service";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getDbToolBySlug(slug);
  if (!tool || !tool.enabled) return fail(404, "NOT_FOUND", "Tool not found.");
  return ok({ tool });
}
