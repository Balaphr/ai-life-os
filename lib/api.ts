import { NextResponse, type NextRequest } from "next/server";

export interface ApiSuccess<T = Record<string, unknown>> {
  success: true;
  data: T;
  message: string;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function ok<T = Record<string, unknown>>(data: T, message = "Operation completed"): NextResponse {
  return NextResponse.json({ success: true, data, message } satisfies ApiSuccess<T>, { status: 200 });
}

export function created<T = Record<string, unknown>>(data: T, message = "Created"): NextResponse {
  return NextResponse.json({ success: true, data, message } satisfies ApiSuccess<T>, { status: 201 });
}

export function fail(status: number, code: string, message: string, details?: unknown): NextResponse {
  return NextResponse.json(
    { success: false, error: { code, message, ...(details !== undefined ? { details } : {}) } } satisfies ApiErrorBody,
    { status }
  );
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

// Simple in-memory fixed-window rate limiter. Suitable for a single-node deploy;
// swap for a shared store (Redis/Cloudflare KV) when scaling horizontally.
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowSeconds: number): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || entry.reset <= now) {
    buckets.set(key, { count: 1, reset: now + windowSeconds * 1000 });
    return { allowed: true, retryAfter: 0 };
  }
  entry.count += 1;
  if (entry.count > limit) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.reset - now) / 1000)) };
  }
  return { allowed: true, retryAfter: 0 };
}

let lastSweep = 0;
export function enforceRateLimit(req: NextRequest, bucket: string, limit: number, windowSeconds: number): NextResponse | null {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [key, value] of buckets) {
      if (value.reset <= now) buckets.delete(key);
    }
  }
  const result = rateLimit(`${bucket}:${getClientIp(req)}`, limit, windowSeconds);
  if (result.allowed) return null;
  return fail(429, "RATE_LIMITED", "Too many requests. Please try again shortly.", { retryAfter: result.retryAfter });
}

// Origin check for cookie-authenticated mutating requests. Browser requests
// always send Origin; non-browser clients (curl, server-to-server) omit it.
export function assertSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function assertMutationAllowed(req: NextRequest): NextResponse | null {
  if (!assertSameOrigin(req)) {
    return fail(403, "FORBIDDEN", "Cross-origin requests are not allowed.");
  }
  return null;
}

export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T | null> {
  const contentType = req.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  try {
    const text = await req.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function isAdminUser(role: string | undefined): boolean {
  return role === "admin";
}
