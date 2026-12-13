import seedData from "@/db/seed-data.json";
import toolContent from "@/db/tool-content.json";
import type { ToolDefinition } from "@/lib/types";

interface SeedPlan {
  slug: string;
  name: string;
  monthly_price_cents: number;
  currency: string;
  sort_order: number;
  limits: Record<string, unknown>;
}

interface SeedCategory {
  slug: string;
  name: string;
  description: string;
  sort_order: number;
}

const contentMap = toolContent as Record<
  string,
  { instructions?: string[]; examples?: { label: string; value: string }[]; related?: string[] }
>;

interface SeedTool {
  slug: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  keywords: string[];
  icon: string;
  premium_only: boolean;
  config: Record<string, unknown>;
  faq: { q: string; a: string }[];
  sort_order: number;
}

export const TOOL_DEFINITIONS: ToolDefinition[] = (seedData.tools as SeedTool[]).map((tool) => {
  const extra = contentMap[tool.slug] || {};
  return {
    slug: tool.slug,
    name: tool.name,
    category: tool.category,
    tagline: tool.tagline,
    description: tool.description,
    keywords: tool.keywords || [],
    icon: tool.icon,
    premiumOnly: Boolean(tool.premium_only),
    config: tool.config || {},
    faq: tool.faq || [],
    sortOrder: tool.sort_order ?? 0,
    instructions: extra.instructions || [],
    examples: extra.examples || [],
    related: extra.related || [],
  };
});

export const PLAN_DEFINITIONS = seedData.plans as SeedPlan[];
export const CATEGORY_DEFINITIONS = seedData.categories as SeedCategory[];
export const SEED_SETTINGS = seedData.settings as Record<string, unknown>;

export function getAllToolDefinitions(): ToolDefinition[] {
  return TOOL_DEFINITIONS;
}

export function getToolDefinition(slug: string): ToolDefinition | undefined {
  return TOOL_DEFINITIONS.find((t) => t.slug === slug);
}

export function getToolsByCategory(category: string): ToolDefinition[] {
  return TOOL_DEFINITIONS.filter((t) => t.category === category).sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getCategoryDefinition(slug: string): SeedCategory | undefined {
  return CATEGORY_DEFINITIONS.find((c) => c.slug === slug);
}

export function getRelatedDefinitions(slug: string): ToolDefinition[] {
  const tool = getToolDefinition(slug);
  if (!tool) return [];
  const related = tool.related
    .map((r) => getToolDefinition(r))
    .filter((t): t is ToolDefinition => Boolean(t));
  if (related.length >= 3) return related.slice(0, 3);
  const sameCategory = getToolsByCategory(tool.category).filter((t) => t.slug !== slug);
  const merged = [...related];
  for (const candidate of sameCategory) {
    if (merged.length >= 3) break;
    if (!merged.some((m) => m.slug === candidate.slug)) merged.push(candidate);
  }
  return merged.slice(0, 3);
}

export function searchToolDefinitions(query: string): ToolDefinition[] {
  const q = query.trim().toLowerCase();
  if (!q) return TOOL_DEFINITIONS;
  const terms = q.split(/\s+/);
  return TOOL_DEFINITIONS.filter((tool) => {
    const haystack = [tool.name, tool.tagline, tool.description, ...tool.keywords].join(" ").toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
