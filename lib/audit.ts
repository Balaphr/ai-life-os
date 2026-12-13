import { getDb } from "./db";

export function audit(
  actorUserId: string | null,
  action: string,
  targetType?: string | null,
  targetId?: string | null,
  metadata: Record<string, unknown> = {}
): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO audit_logs (id, actor_user_id, action, target_type, target_id, metadata_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        crypto.randomUUID(),
        actorUserId,
        action,
        targetType ?? null,
        targetId ?? null,
        JSON.stringify(metadata),
        new Date().toISOString()
      );
  } catch {
    /* auditing must never block the primary operation */
  }
}
