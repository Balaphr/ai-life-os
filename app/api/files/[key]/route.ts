import { type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { isSafeKey, readTempObject, deleteTempObject } from "@/lib/storage";
import { fail } from "@/lib/api";
import type { ProcessingJobRow } from "@/lib/types";

export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!isSafeKey(key)) return fail(400, "INVALID_KEY", "Invalid download key.");

  const db = getDb();
  const job = db.prepare("SELECT * FROM processing_jobs WHERE temporary_object_key = ?").get(key) as ProcessingJobRow | undefined;
  if (!job) return fail(404, "NOT_FOUND", "This download link is invalid or has expired.");
  if (job.expires_at && new Date(job.expires_at).getTime() < Date.now()) {
    deleteTempObject(key);
    db.prepare("DELETE FROM processing_jobs WHERE id = ?").run(job.id);
    return fail(410, "EXPIRED", "This download link has expired.");
  }
  const session = await getSessionUser();
  if (session && job.user_id && job.user_id !== session.user.id) {
    return fail(403, "FORBIDDEN", "You do not have access to this file.");
  }

  const bytes = readTempObject(key);
  if (!bytes) return fail(404, "NOT_FOUND", "The temporary file is no longer available.");

  const filename = job.tool_id ? `utilityhub-${key}.pdf` : `utilityhub-${key}`;
  return new Response(bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(bytes.length),
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
