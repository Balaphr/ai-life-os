import { getDb } from "@/lib/db";
import { getToolDefinition } from "./registry";
import type { CategoryRow, ToolDefinition, ToolRow } from "@/lib/types";

export interface DbTool extends ToolDefinition {
  id: string;
  enabled: boolean;
  categoryName: string;
  categorySlug: string;
}

function mergeTool(row: ToolRow, category: CategoryRow): DbTool {
  const base = getToolDefinition(row.slug) || {
    slug: row.slug,
    name: row.name,
    category: category.slug,
    tagline: row.description,
    description: row.description,
    keywords: [],
    icon: "Wrench",
    premiumOnly: Boolean(row.premium_only),
    config: {},
    faq: [],
    sortOrder: row.sort_order,
    instructions: [],
    examples: [],
    related: [],
  };
  let config: Record<string, unknown> = {};
  try {
    config = JSON.parse(row.config_json || "{}");
  } catch {
    config = {};
  }
  return {
    ...base,
    id: row.id,
    name: row.name || base.name,
    description: row.description || base.description,
    tagline: row.description ? base.tagline : base.tagline,
    premiumOnly: Boolean(row.premium_only),
    enabled: Boolean(row.enabled),
    config,
    categoryName: category.name,
    categorySlug: category.slug,
    sortOrder: row.sort_order ?? base.sortOrder,
  };
}

export function getDbTools(): DbTool[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT t.*, c.name AS category_name, c.slug AS category_slug
       FROM tools t JOIN categories c ON c.id = t.category_id
       ORDER BY c.sort_order, t.sort_order`
    )
    .all() as (ToolRow & { category_name: string; category_slug: string })[];
  const categories = getCategoryMap();
  return rows.map((row) => mergeTool(row, categories.get(row.category_id)!));
}

export function getDbToolBySlug(slug: string): DbTool | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT t.*, c.name AS category_name, c.slug AS category_slug FROM tools t JOIN categories c ON c.id = t.category_id WHERE t.slug = ?`)
    .get(slug) as (ToolRow & { category_name: string; category_slug: string }) | undefined;
  if (!row) return null;
  const category = db.prepare("SELECT * FROM categories WHERE id = ?").get(row.category_id) as CategoryRow;
  return mergeTool(row, category);
}

export function getDbCategories(): CategoryRow[] {
  return getDb().prepare("SELECT * FROM categories ORDER BY sort_order").all() as CategoryRow[];
}

export function getCategoryMap(): Map<string, CategoryRow> {
  return new Map(
    (getDb().prepare("SELECT * FROM categories").all() as CategoryRow[]).map((c) => [c.id, c])
  );
}

export function getDbToolById(id: string): DbTool | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT t.*, c.name AS category_name, c.slug AS category_slug FROM tools t JOIN categories c ON c.id = t.category_id WHERE t.id = ?`)
    .get(id) as (ToolRow & { category_name: string; category_slug: string }) | undefined;
  if (!row) return null;
  const category = db.prepare("SELECT * FROM categories WHERE id = ?").get(row.category_id) as CategoryRow;
  return mergeTool(row, category);
}
