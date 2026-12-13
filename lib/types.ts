// Shared row types mirroring db/schema.sql.

export interface UserRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  role: "user" | "admin";
  status: "active" | "suspended" | "deleted";
  email_verified: number;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: "user" | "admin";
  status: "active" | "suspended" | "deleted";
  emailVerified: boolean;
  createdAt: string;
}

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface PlanLimits {
  max_file_mb: number;
  daily_operations: number;
  monthly_operations: number;
  batch_files: number;
  history_days: number;
  api_access: boolean;
  priority_queue: boolean;
  saved_workflows: boolean;
}

export interface PlanRow {
  id: string;
  slug: string;
  name: string;
  monthly_price_cents: number;
  currency: string;
  active: number;
  limits_json: string;
  sort_order: number;
  created_at: string;
}

export interface SubscriptionRow {
  id: string;
  user_id: string;
  plan_id: string;
  provider: string;
  provider_subscription_id: string | null;
  provider_customer_id: string | null;
  status: "inactive" | "trialing" | "active" | "past_due" | "canceled" | "incomplete";
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  sort_order: number;
}

export interface ToolRow {
  id: string;
  slug: string;
  name: string;
  category_id: string;
  description: string;
  enabled: number;
  premium_only: number;
  config_json: string;
  sort_order: number;
  created_at: string;
}

export interface UsageLogRow {
  id: string;
  user_id: string | null;
  tool_id: string | null;
  action: string;
  units_used: number;
  processing_status: "success" | "error" | "rejected";
  metadata_json: string;
  created_at: string;
}

export interface ProcessingJobRow {
  id: string;
  user_id: string | null;
  tool_id: string | null;
  status: "pending" | "processing" | "completed" | "failed" | "expired";
  input_size: number;
  output_size: number;
  temporary_object_key: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface SavedToolRow {
  id: string;
  user_id: string;
  tool_id: string;
  created_at: string;
}

export interface SystemSettingsRow {
  setting_key: string;
  setting_value: string;
  updated_at: string;
}

export interface Entitlement {
  plan: PlanRow;
  limits: PlanLimits;
  subscription: SubscriptionRow | null;
  rank: number;
  isPaid: boolean;
}

export interface ToolDefinition {
  slug: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  keywords: string[];
  icon: string;
  premiumOnly: boolean;
  config: Record<string, unknown>;
  faq: { q: string; a: string }[];
  sortOrder: number;
  instructions: string[];
  examples: { label: string; value: string }[];
  related: string[];
}
