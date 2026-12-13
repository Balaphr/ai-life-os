import { getDb } from "./db";
import { env } from "./env";

export interface SendResult {
  delivered: boolean;
  channel: "resend" | "outbox";
  error?: string;
}

export async function sendEmail(to: string, subject: string, text: string): Promise<SendResult> {
  if (env.resendApiKey) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.emailFrom,
          to: [to],
          subject,
          text,
        }),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        return { delivered: false, channel: "resend", error: `Resend error ${response.status}: ${body}` };
      }
      return { delivered: true, channel: "resend" };
    } catch (error) {
      return { delivered: false, channel: "resend", error: error instanceof Error ? error.message : "Unknown error" };
    }
  }

  // No provider configured: record the message so it can be inspected in dev.
  const db = getDb();
  db.prepare("INSERT INTO email_outbox (id, to_email, subject, body_text, created_at) VALUES (?, ?, ?, ?, ?)").run(
    crypto.randomUUID(),
    to,
    subject,
    text,
    new Date().toISOString()
  );
  return { delivered: true, channel: "outbox" };
}

export async function sendVerificationEmail(to: string, link: string): Promise<SendResult> {
  return sendEmail(
    to,
    "Verify your UtilityHub account",
    `Welcome to UtilityHub!\n\nPlease confirm your email address by opening the link below:\n${link}\n\nThis link expires in 24 hours.\n\nIf you did not create this account, you can ignore this message.`
  );
}

export async function sendPasswordResetEmail(to: string, link: string): Promise<SendResult> {
  return sendEmail(
    to,
    "Reset your UtilityHub password",
    `We received a request to reset your UtilityHub password.\n\nOpen the link below to choose a new password:\n${link}\n\nThis link expires in 1 hour. If you did not request a reset, you can ignore this message.`
  );
}
