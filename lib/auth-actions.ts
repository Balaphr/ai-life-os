// Server-only email verification helpers shared by the auth API route and
// the verify-email page (so the page can verify before rendering).
import { createHash } from "node:crypto";
import { getDb } from "@/lib/db";

export interface VerifyResult {
  ok: boolean;
  alreadyVerified?: boolean;
  message: string;
}

export function verifyEmailToken(token: string): VerifyResult {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, user_id, expires_at, used_at FROM email_tokens WHERE token_hash = ? AND type = 'verification' LIMIT 1"
    )
    .get(createHash("sha256").update(token).digest("hex")) as { id: string; user_id: string; expires_at: string; used_at: string | null } | undefined;

  if (!row) return { ok: false, message: "This verification link is invalid. Please request a new one." };
  if (row.used_at) {
    return { ok: false, alreadyVerified: true, message: "This verification link was already used." };
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return { ok: false, message: "This verification link has expired. Please request a new one." };
  }

  db.prepare("UPDATE email_tokens SET used_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
  db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(row.user_id);
  return { ok: true, message: "Your email address is verified. You can now log in." };
}

export function consumeResetToken(token: string): { ok: boolean; message: string } {
  const db = getDb();
  const row = db
    .prepare("SELECT id, expires_at, used_at FROM email_tokens WHERE token_hash = ? AND type = 'password_reset' LIMIT 1")
    .get(createHash("sha256").update(token).digest("hex")) as { id: string; expires_at: string; used_at: string | null } | undefined;
  if (!row) return { ok: false, message: "This reset link is invalid. Please request a new one." };
  if (row.used_at) return { ok: false, message: "This reset link has already been used. Please request a new one." };
  if (new Date(row.expires_at).getTime() < Date.now()) return { ok: false, message: "This reset link has expired. Please request a new one." };
  return { ok: true, message: "" };
}
