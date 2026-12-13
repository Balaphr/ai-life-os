import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Please log in.");
  if (session.user.role !== "admin") return fail(403, "FORBIDDEN", "Administrator access required.");
  const rows = getDb()
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100")
    .all();
  return ok({ audit: rows });
}
