// Shared helpers for database scripts (plain Node, no TS runtime required).
import Database from "better-sqlite3";
import { readFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID, scryptSync, timingSafeEqual, randomBytes } from "node:crypto";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export const ROOT = root;

export function loadEnv() {
  const envPath = resolve(root, ".env.local");
  if (!existsSync(envPath)) return;
  const text = readFileSync(envPath, "utf8");
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

export function dbPath() {
  const p = process.env.DATABASE_PATH || "./data/utilityhub.db";
  return resolve(root, p);
}

export function openDb() {
  loadEnv();
  const path = dbPath();
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

export function runSchema(db) {
  const schema = readFileSync(resolve(root, "db/schema.sql"), "utf8");
  db.exec(schema);
}

export function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password, stored) {
  if (!stored) return false;
  const parts = String(stored).split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  const actual = scryptSync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function uuid() {
  return randomUUID();
}

export function nowIso() {
  return new Date().toISOString();
}

export function seedDatabase(db) {
  const data = JSON.parse(readFileSync(resolve(root, "db/seed-data.json"), "utf8"));

  const insertPlan = db.prepare(`
    INSERT INTO plans (id, slug, name, monthly_price_cents, currency, active, limits_json, sort_order, created_at)
    VALUES (@id, @slug, @name, @monthly_price_cents, @currency, 1, @limits_json, @sort_order, @created_at)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name,
      monthly_price_cents = excluded.monthly_price_cents,
      currency = excluded.currency,
      active = excluded.active,
      limits_json = excluded.limits_json,
      sort_order = excluded.sort_order
  `);

  const insertCategory = db.prepare(`
    INSERT INTO categories (id, slug, name, description, sort_order)
    VALUES (@id, @slug, @name, @description, @sort_order)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      sort_order = excluded.sort_order
  `);

  const insertTool = db.prepare(`
    INSERT INTO tools (id, slug, name, category_id, description, enabled, premium_only, config_json, sort_order, created_at)
    VALUES (@id, @slug, @name, @category_id, @description, 1, @premium_only, @config_json, @sort_order, @created_at)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name,
      category_id = excluded.category_id,
      description = excluded.description,
      premium_only = excluded.premium_only,
      config_json = excluded.config_json,
      sort_order = excluded.sort_order
  `);

  const insertSetting = db.prepare(`
    INSERT INTO system_settings (setting_key, setting_value, updated_at)
    VALUES (@key, @value, @updated_at)
    ON CONFLICT(setting_key) DO UPDATE SET
      setting_value = excluded.setting_value,
      updated_at = excluded.updated_at
  `);

  const tx = db.transaction(() => {
    for (const plan of data.plans) {
      insertPlan.run({
        id: uuid(),
        slug: plan.slug,
        name: plan.name,
        monthly_price_cents: plan.monthly_price_cents,
        currency: plan.currency || "usd",
        limits_json: JSON.stringify(plan.limits || {}),
        sort_order: plan.sort_order ?? 0,
        created_at: nowIso(),
      });
    }

    for (const cat of data.categories) {
      insertCategory.run({
        id: uuid(),
        slug: cat.slug,
        name: cat.name,
        description: cat.description || "",
        sort_order: cat.sort_order ?? 0,
      });
    }

    const categoryIdBySlug = new Map(
      db.prepare("SELECT id, slug FROM categories").all().map((r) => [r.slug, r.id])
    );

    for (const tool of data.tools) {
      insertTool.run({
        id: uuid(),
        slug: tool.slug,
        name: tool.name,
        category_id: categoryIdBySlug.get(tool.category),
        description: tool.description || "",
        premium_only: tool.premium_only ? 1 : 0,
        config_json: JSON.stringify(tool.config || {}),
        sort_order: tool.sort_order ?? 0,
        created_at: nowIso(),
      });
    }

    for (const [key, value] of Object.entries(data.settings || {})) {
      insertSetting.run({ key, value: JSON.stringify(value), updated_at: nowIso() });
    }

    // Bootstrap administrator
    const adminEmail = (process.env.ADMIN_EMAIL || "admin@utilityhub.local").toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "Admin#12345";
    const existingAdmin = db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail);
    if (!existingAdmin) {
      db.prepare(`
        INSERT INTO users (id, email, full_name, password_hash, role, status, email_verified, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'admin', 'active', 1, ?, ?)
      `).run(uuid(), adminEmail, "Administrator", hashPassword(adminPassword), nowIso(), nowIso());
      console.log(`[seed] created admin user ${adminEmail}`);
    } else {
      db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existingAdmin.id);
    }

    // Demo user with a Starter subscription
    const demoEmail = "demo@utilityhub.local";
    let demo = db.prepare("SELECT id FROM users WHERE email = ?").get(demoEmail);
    if (!demo) {
      const id = uuid();
      db.prepare(`
        INSERT INTO users (id, email, full_name, password_hash, role, status, email_verified, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'user', 'active', 1, ?, ?)
      `).run(id, demoEmail, "Demo User", hashPassword("Demo#12345"), nowIso(), nowIso());
      demo = { id };
      console.log(`[seed] created demo user ${demoEmail}`);
    }
    const starter = db.prepare("SELECT id FROM plans WHERE slug = 'starter'").get();
    if (starter && !db.prepare("SELECT id FROM subscriptions WHERE user_id = ?").get(demo.id)) {
      const start = new Date();
      const end = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      db.prepare(`
        INSERT INTO subscriptions (id, user_id, plan_id, provider, status, current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at)
        VALUES (?, ?, ?, 'stripe', 'active', ?, ?, 0, ?, ?)
      `).run(uuid(), demo.id, starter.id, start.toISOString(), end.toISOString(), nowIso(), nowIso());
      console.log("[seed] created Starter subscription for demo user");
    }
  });

  tx();
  return {
    plans: db.prepare("SELECT COUNT(*) c FROM plans").get().c,
    categories: db.prepare("SELECT COUNT(*) c FROM categories").get().c,
    tools: db.prepare("SELECT COUNT(*) c FROM tools").get().c,
  };
}

export function removeDatabase() {
  loadEnv();
  const path = dbPath();
  for (const suffix of ["", "-wal", "-shm"]) {
    if (existsSync(path + suffix)) rmSync(path + suffix, { force: true });
  }
}
