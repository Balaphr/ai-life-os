import { type NextRequest } from "next/server";
import { fail, ok, readJson, enforceRateLimit, assertMutationAllowed } from "@/lib/api";
import { contactSchema } from "@/lib/validation";
import { sendEmail } from "@/lib/email";
import { audit } from "@/lib/audit";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  const mutation = assertMutationAllowed(req);
  if (mutation) return mutation;
  const limiter = enforceRateLimit(req, "contact", 5, 60);
  if (limiter) return limiter;
  const body = await readJson(req);
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) return fail(400, "INVALID_INPUT", parsed.error.issues[0]?.message || "Please check your message.");
  const db = getDb();
  const result = await sendEmail(
    process.env.SUPPORT_EMAIL || "support@utilityhub.local",
    `Contact form: ${parsed.data.subject}`,
    `From: ${parsed.data.name} <${parsed.data.email}>\n\n${parsed.data.message}`
  );
  if (!result.delivered) {
    // Store the message anyway so support can read it from the outbox.
    db.prepare("INSERT INTO email_outbox (id, to_email, subject, body_text, created_at) VALUES (?, ?, ?, ?, ?)").run(
      crypto.randomUUID(),
      process.env.SUPPORT_EMAIL || "support@utilityhub.local",
      `Contact form: ${parsed.data.subject}`,
      `From: ${parsed.data.name} <${parsed.data.email}>\n\n${parsed.data.message}`,
      new Date().toISOString()
    );
  }
  audit(null, "contact.message", null, null, { email: parsed.data.email, subject: parsed.data.subject });
  return ok({ channel: result.channel }, "Thanks! Your message has been sent. We usually reply within two business days.");
}
