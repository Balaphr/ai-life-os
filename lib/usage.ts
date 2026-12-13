import { getDb } from "./db";
import { parseLimits } from "./plans";
import type { Entitlement, ToolRow, UsageLogRow } from "./types";

export interface UsageCheck {
  allowed: boolean;
  reason?: string;
  dailyUsed: number;
  dailyLimit: number;
  monthlyUsed: number;
  monthlyLimit: number;
  remainingDaily: number;
}

function startOfUtcDay(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

function startOfUtcMonth(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function getUsageCounts(userId: string): { daily: number; monthly: number } {
  const db = getDb();
  const daily = (
    db.prepare("SELECT COALESCE(SUM(units_used),0) AS c FROM usage_logs WHERE user_id = ? AND created_at >= ?").get(
      userId,
      startOfUtcDay()
    ) as { c: number }
  ).c;
  const monthly = (
    db.prepare("SELECT COALESCE(SUM(units_used),0) AS c FROM usage_logs WHERE user_id = ? AND created_at >= ?").get(
      userId,
      startOfUtcMonth()
    ) as { c: number }
  ).c;
  return { daily, monthly };
}

export function getToolUsageCounts(userId: string, toolId: string): { daily: number; monthly: number } {
  const db = getDb();
  const daily = (
    db
      .prepare("SELECT COALESCE(SUM(units_used),0) AS c FROM usage_logs WHERE user_id = ? AND tool_id = ? AND created_at >= ?")
      .get(userId, toolId, startOfUtcDay()) as { c: number }
  ).c;
  const monthly = (
    db
      .prepare("SELECT COALESCE(SUM(units_used),0) AS c FROM usage_logs WHERE user_id = ? AND tool_id = ? AND created_at >= ?")
      .get(userId, toolId, startOfUtcMonth()) as { c: number }
  ).c;
  return { daily, monthly };
}

export function logUsage(params: {
  userId: string | null;
  toolId?: string | null;
  action: string;
  unitsUsed?: number;
  status?: "success" | "error" | "rejected";
  metadata?: Record<string, unknown>;
}): UsageLogRow {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO usage_logs (id, user_id, tool_id, action, units_used, processing_status, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.userId,
    params.toolId ?? null,
    params.action,
    params.unitsUsed ?? 1,
    params.status ?? "success",
    JSON.stringify(params.metadata || {}),
    now
  );
  return db.prepare("SELECT * FROM usage_logs WHERE id = ?").get(id) as UsageLogRow;
}

export function checkUsage(userId: string, entitlement: Entitlement): UsageCheck {
  const limits = parseLimits(entitlement.plan?.limits_json);
  const { daily, monthly } = getUsageCounts(userId);
  const remainingDaily = Math.max(0, limits.daily_operations - daily);
  if (limits.daily_operations > 0 && daily >= limits.daily_operations) {
    return {
      allowed: false,
      reason: "You have reached your daily usage limit. Upgrade your plan to continue.",
      dailyUsed: daily,
      dailyLimit: limits.daily_operations,
      monthlyUsed: monthly,
      monthlyLimit: limits.monthly_operations,
      remainingDaily: 0,
    };
  }
  if (limits.monthly_operations > 0 && monthly >= limits.monthly_operations) {
    return {
      allowed: false,
      reason: "You have reached your monthly usage limit. Upgrade your plan to continue.",
      dailyUsed: daily,
      dailyLimit: limits.daily_operations,
      monthlyUsed: monthly,
      monthlyLimit: limits.monthly_operations,
      remainingDaily: 0,
    };
  }
  return {
    allowed: true,
    dailyUsed: daily,
    dailyLimit: limits.daily_operations,
    monthlyUsed: monthly,
    monthlyLimit: limits.monthly_operations,
    remainingDaily,
  };
}

export function getUserHistory(userId: string, limit = 50): UsageLogRow[] {
  return getDb()
    .prepare("SELECT * FROM usage_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?")
    .all(userId, limit) as UsageLogRow[];
}

export function getSavedToolIds(userId: string): string[] {
  return (
    getDb().prepare("SELECT tool_id FROM saved_tools WHERE user_id = ? ORDER BY created_at DESC").all(userId) as {
      tool_id: string;
    }[]
  ).map((r) => r.tool_id);
}

export function toolRequiresServerProcessing(tool: ToolRow | undefined): boolean {
  if (!tool) return false;
  try {
    const config = JSON.parse(tool.config_json || "{}");
    return Boolean(config.server_processing);
  } catch {
    return false;
  }
}
