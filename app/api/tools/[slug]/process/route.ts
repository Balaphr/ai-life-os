import { type NextRequest } from "next/server";
import { fail, ok, enforceRateLimit, assertMutationAllowed, getClientIp } from "@/lib/api";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { getDbToolBySlug } from "@/lib/tools/service";
import { getSessionUser } from "@/lib/session";
import { getEntitlement } from "@/lib/plans";
import { checkUsage, logUsage } from "@/lib/usage";
import { isServerProcessable, processFiles } from "@/lib/file-processing";
import { newObjectKey, saveTempObject } from "@/lib/storage";
import { audit } from "@/lib/audit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, `process:${slug}`, 30, 60);
  if (limiter) return limiter;

  const session = await getSessionUser();
  if (!session) return fail(401, "UNAUTHENTICATED", "Server-side processing requires an account.");
  if (session.user.status !== "active") return fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.");

  const tool = getDbToolBySlug(slug);
  if (!tool || !tool.enabled) return fail(404, "NOT_FOUND", "Tool not found.");
  if (!isServerProcessable(tool)) {
    return fail(400, "UNSUPPORTED", "This tool processes locally in your browser and does not use server-side processing.");
  }

  const entitlement = getEntitlement(session.user.id);
  const check = checkUsage(session.user.id, entitlement);
  if (!check.allowed) {
    logUsage({ userId: session.user.id, toolId: tool.id, action: "process", status: "rejected" });
    return fail(402, "USAGE_LIMIT", check.reason || "Usage limit reached.", { check });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail(400, "INVALID_INPUT", "Expected multipart form data.");
  }
  const uploaded = form.getAll("files").filter((value): value is File => value instanceof File && value.size > 0);
  if (uploaded.length === 0) return fail(400, "NO_FILES", "Please upload at least one file.");

  const config = tool.config as { max_files?: number; accept?: string };
  const maxFiles = Math.min(config.max_files ?? 20, entitlement.limits.batch_files, 50);
  if (uploaded.length > maxFiles) return fail(400, "TOO_MANY_FILES", `This tool accepts up to ${maxFiles} files.`);

  const maxSize = Math.min(entitlement.limits.max_file_mb, env.maxUploadMb) * 1024 * 1024;
  const expected = config.accept || "";
  const normalizedExpected = expected.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
  const inputSize = uploaded.reduce((sum, file) => sum + file.size, 0);
  if (inputSize > maxSize * Math.max(1, maxFiles)) {
    return fail(413, "FILE_TOO_LARGE", "The total upload size is too large for your plan.");
  }
  for (const file of uploaded) {
    if (file.size > maxSize) return fail(413, "FILE_TOO_LARGE", `"${file.name}" exceeds the ${Math.round(maxSize / 1024 / 1024)} MB limit.`);
    const ext = `.${file.name.split(".").pop()?.toLowerCase()}`;
    const matches = normalizedExpected.some((value) => value === ext || value === file.type.toLowerCase() || value === "*");
    if (normalizedExpected.length > 0 && !matches) {
      return fail(415, "INVALID_FILE_TYPE", `"${file.name}" is not a supported file type.`);
    }
  }

  let options: Record<string, unknown> = {};
  const rawOptions = form.get("options");
  if (typeof rawOptions === "string") {
    try {
      options = JSON.parse(rawOptions);
    } catch {
      return fail(400, "INVALID_INPUT", "Options must be valid JSON.");
    }
  }

  try {
    const files = await Promise.all(
      uploaded.map(async (file) => ({
        name: file.name,
        type: file.type,
        bytes: new Uint8Array(await file.arrayBuffer()),
      }))
    );
    const output = await processFiles({ toolSlug: slug, files, options });
    const key = newObjectKey();
    saveTempObject(key, output.bytes);
    const expiresAt = new Date(Date.now() + env.tempRetentionMinutes * 60 * 1000).toISOString();
    const jobId = crypto.randomUUID();
    getDb().prepare(
      `INSERT INTO processing_jobs (id, user_id, tool_id, status, input_size, output_size, temporary_object_key, expires_at, created_at)
       VALUES (?, ?, ?, 'completed', ?, ?, ?, ?, ?)`
    ).run(jobId, session.user.id, tool.id, inputSize, output.bytes.length, key, expiresAt, new Date().toISOString());
    logUsage({ userId: session.user.id, toolId: tool.id, action: "process", unitsUsed: 1, status: "success", metadata: { server: true, jobId } });
    audit(session.user.id, "tool.process", "tool", tool.id, { jobId, files: uploaded.length, ip: getClientIp(req) });
    return ok({
      downloadUrl: `/api/files/${key}`,
      jobId,
      filename: output.filename,
      size: output.bytes.length,
      expiresAt,
    });
  } catch (error) {
    logUsage({ userId: session.user.id, toolId: tool.id, action: "process", status: "error", metadata: { server: true } });
    return fail(422, "PROCESSING_FAILED", error instanceof Error ? error.message : "Processing failed.");
  }
}
