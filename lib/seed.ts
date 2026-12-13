import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { hashPassword } from "./password";
import seedData from "@/db/seed-data.json";

// Idempotent bootstrap used by the app so a fresh clone works without running
// the CLI seed first. The CLI script (scripts/seed.mjs) performs the same job.
export function ensureSeed(db: Database.Database): void {
  const planCount = (db.prepare("SELECT COUNT(*) AS c FROM plans").get() as { c: number }).c;
  if (planCount > 0) return;

  const insertPlan = db.prepare(`
    INSERT INTO plans (id, slug, name, monthly_price_cents, currency, active, limits_json, sort_order, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)
    ON CONFLICT(slug) DO NOTHING
  `);
  const insertCategory = db.prepare(`
    INSERT INTO categories (id, slug, name, description, sort_order) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO NOTHING
  `);
  const insertTool = db.prepare(`
    INSERT INTO tools (id, slug, name, category_id, description, enabled, premium_only, config_json, sort_order, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    ON CONFLICT(slug) DO NOTHING
  `);
  const insertSetting = db.prepare(`
    INSERT INTO system_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(setting_key) DO NOTHING
  `);

  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    for (const plan of seedData.plans) {
      insertPlan.run(
        randomUUID(),
        plan.slug,
        plan.name,
        plan.monthly_price_cents,
        plan.currency || "usd",
        JSON.stringify(plan.limits || {}),
        plan.sort_order ?? 0,
        now
      );
    }
    for (const cat of seedData.categories) {
      insertCategory.run(randomUUID(), cat.slug, cat.name, cat.description || "", cat.sort_order ?? 0);
    }
    const categoryId = new Map(
      (db.prepare("SELECT id, slug FROM categories").all() as { id: string; slug: string }[]).map((r) => [r.slug, r.id])
    );
    for (const tool of seedData.tools) {
      insertTool.run(
        randomUUID(),
        tool.slug,
        tool.name,
        categoryId.get(tool.category),
        tool.description || "",
        tool.premium_only ? 1 : 0,
        JSON.stringify(tool.config || {}),
        tool.sort_order ?? 0,
        now
      );
    }
    for (const [key, value] of Object.entries((seedData.settings as Record<string, unknown>) || {})) {
      insertSetting.run(key, JSON.stringify(value), now);
    }

    const adminEmail = (process.env.ADMIN_EMAIL || "admin@utilityhub.local").toLowerCase();
    const adminExists = db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail);
    if (!adminExists) {
      db.prepare(`
        INSERT INTO users (id, email, full_name, password_hash, role, status, email_verified, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'admin', 'active', 1, ?, ?)
      `).run(randomUUID(), adminEmail, "Administrator", hashPassword(process.env.ADMIN_PASSWORD || "Admin#12345"), now, now);
    }
    const demoEmail = "demo@utilityhub.local";
    const demoExists = db.prepare("SELECT id FROM users WHERE email = ?").get(demoEmail);
    if (!demoExists) {
      db.prepare(`
        INSERT INTO users (id, email, full_name, password_hash, role, status, email_verified, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'user', 'active', 1, ?, ?)
      `).run(randomUUID(), demoEmail, "Demo User", hashPassword("Demo#12345"), now, now);
    }
  });
  tx();
}
