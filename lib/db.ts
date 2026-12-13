import Database from "better-sqlite3";
import { readFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { env } from "./env";
import { ensureSeed } from "./seed";
import type { ProcessingJobRow } from "./types";

// Reuse a single connection across hot reloads / route invocations.
const globalStore = globalThis as unknown as { __utilityhubDb?: Database.Database };

function startMaintenance(db: Database.Database) {
  const globalTimer = globalThis as unknown as { __utilityhubMaintenance?: ReturnType<typeof setInterval> };
  if (globalTimer.__utilityhubMaintenance) return;

  const timer = setInterval(() => {
    try {
      const now = new Date().toISOString();
      const expired = db
        .prepare("SELECT temporary_object_key FROM processing_jobs WHERE expires_at IS NOT NULL AND expires_at < ? AND status IN ('completed','failed')")
        .all(now) as { temporary_object_key: string | null }[];
      db.prepare("DELETE FROM processing_jobs WHERE expires_at IS NOT NULL AND expires_at < ?").run(now);
      db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
      db.prepare("DELETE FROM email_tokens WHERE expires_at < ? AND used_at IS NULL").run(now);
      // Best-effort removal of orphaned temporary objects.
      for (const row of expired) {
        if (!row.temporary_object_key) continue;
        try {
          rmSync(resolve(process.cwd(), env.storageDir, row.temporary_object_key), { force: true });
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* maintenance must never crash the app */
    }
  }, 15 * 60 * 1000);
  // Do not keep the process alive solely for maintenance.
  (timer as unknown as { unref?: () => void }).unref?.();
  globalTimer.__utilityhubMaintenance = timer;
}

export function getDb(): Database.Database {
  if (!globalStore.__utilityhubDb) {
    const path = resolve(process.cwd(), env.databasePath);
    mkdirSync(dirname(path), { recursive: true });
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    const schema = readFileSync(resolve(process.cwd(), "db/schema.sql"), "utf8");
    db.exec(schema);
    ensureSeed(db);
    startMaintenance(db);
    globalStore.__utilityhubDb = db;
  }
  return globalStore.__utilityhubDb;
}

export function isExpired(job: ProcessingJobRow, now = new Date().toISOString()): boolean {
  return Boolean(job.expires_at && job.expires_at < now);
}
