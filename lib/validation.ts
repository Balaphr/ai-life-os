import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(100)
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/[0-9]/, "Password must contain a number");

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your name").max(80),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(100),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Invalid or expired token"),
  password: passwordSchema,
});

export const resendVerificationSchema = z.object({ email: emailSchema });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: emailSchema.optional(),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: emailSchema,
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(4000),
});

export const savedToolSchema = z.object({ toolId: z.string().min(1) });

export const adminStatusSchema = z.object({
  status: z.enum(["active", "suspended"]),
  reason: z.string().trim().max(500).optional(),
});

export const adminToolCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  categoryId: z.string().min(1),
  description: z.string().trim().max(4000).default(""),
  premiumOnly: z.boolean().default(false),
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export const adminToolUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  categoryId: z.string().min(1).optional(),
  description: z.string().trim().max(4000).optional(),
  premiumOnly: z.boolean().optional(),
  enabled: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const adminSettingsSchema = z.object({
  site: z
    .object({
      name: z.string().trim().min(1).max(80),
      tagline: z.string().trim().max(160),
      description: z.string().trim().max(500),
      heroHeadline: z.string().trim().max(160),
      heroSubtext: z.string().trim().max(500),
      supportEmail: z.string().trim().email(),
      maintenanceMode: z.boolean(),
    })
    .partial(),
  limits: z
    .object({
      maxUploadMb: z.number().int().min(1).max(1000),
      tempRetentionMinutes: z.number().int().min(5).max(1440),
    })
    .partial(),
  email: z.object({ from: z.string().trim().email() }).partial(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AdminSettingsInput = z.infer<typeof adminSettingsSchema>;
