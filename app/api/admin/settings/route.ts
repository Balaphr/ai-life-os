import { type NextRequest } from "next/server";
import { fail, ok, readJson, assertMutationAllowed, enforceRateLimit } from "@/lib/api";
import { getSessionUser } from "@/lib/session";
import { getSettings, updateSettings } from "@/lib/settings";
import { adminSettingsSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";

async function requireAdmin() {
  const session = await getSessionUser();
  if (!session) return { error: fail(401, "UNAUTHENTICATED", "Please log in."), session: null };
  if (session.user.role !== "admin") return { error: fail(403, "FORBIDDEN", "Administrator access required."), session: null };
  return { error: null, session };
}

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  return ok({ settings: getSettings() });
}

export async function PATCH(req: NextRequest) {
  const { error, session } = await requireAdmin();
  if (error) return error;
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, "admin:settings", 30, 60);
  if (limiter) return limiter;
  const body = await readJson(req);
  const parsed = adminSettingsSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", parsed.error.issues[0]?.message || "Invalid settings.");
  const settings = updateSettings(parsed.data);
  audit(session!.user.id, "admin.settings_update", "settings", null, parsed.data);
  return ok({ settings }, "Settings saved.");
}
