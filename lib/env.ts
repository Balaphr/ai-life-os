// Server-side environment configuration.
// Values are read once at module load. Never import this file from a client component.
function num(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  siteName: process.env.NEXT_PUBLIC_SITE_NAME || "UtilityHub",
  appEnv: process.env.APP_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",

  databasePath: process.env.DATABASE_PATH || "./data/utilityhub.db",
  authSecret: process.env.AUTH_SECRET || "dev-insecure-secret-change-me-please",
  sessionTtlHours: num(process.env.SESSION_TTL_HOURS, 168),
  registrationsEnabled: process.env.REGISTRATIONS_ENABLED !== "false",

  rateLimitWindowSeconds: num(process.env.RATE_LIMIT_WINDOW_SECONDS, 60),
  rateLimitMaxRequests: num(process.env.RATE_LIMIT_MAX_REQUESTS, 60),

  maxUploadMb: num(process.env.MAX_UPLOAD_MB, 50),
  tempRetentionMinutes: num(process.env.TEMP_FILE_RETENTION_MINUTES, 60),
  storageDir: process.env.STORAGE_DIR || "./storage",

  stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
  stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  stripePrices: {
    starter: process.env.STRIPE_PRICE_STARTER || "",
    pro: process.env.STRIPE_PRICE_PRO || "",
    business: process.env.STRIPE_PRICE_BUSINESS || "",
    agency: process.env.STRIPE_PRICE_AGENCY || "",
  },

  resendApiKey: process.env.RESEND_API_KEY || "",
  emailFrom: process.env.EMAIL_FROM || "no-reply@utilityhub.local",
  exposeDevLinks: process.env.EXPOSE_DEV_LINKS === "true",
} as const;

export function isStripeLive(): boolean {
  return Boolean(env.stripeSecretKey && env.stripeSecretKey.startsWith("sk_live"));
}

export function isStripeConfigured(): boolean {
  return Boolean(env.stripeSecretKey);
}
