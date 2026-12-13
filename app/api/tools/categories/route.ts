import { ok } from "@/lib/api";
import { getDbCategories } from "@/lib/tools/service";
import { getDbTools } from "@/lib/tools/service";

export async function GET() {
  const categories = getDbCategories();
  const tools = getDbTools();
  const withCounts = categories.map((category) => ({
    ...category,
    toolCount: tools.filter((tool) => tool.categorySlug === category.slug && tool.enabled).length,
  }));
  return ok({ categories: withCounts });
}
