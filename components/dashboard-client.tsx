"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Alert, EmptyState, Spinner, Stat, Tabs, UsageMeter } from "@/components/ui";
import { ToolIcon } from "@/components/icons";
import type { TabItem } from "@/components/ui";
import type { PlanLimits, PublicUser } from "@/lib/types";

interface ProfileResponse {
  user: PublicUser;
  plan: { slug: string; name: string; badge: string };
  limits: PlanLimits;
  usage: { daily: number; monthly: number };
  subscription: { id: string; status: string } | null;
}

interface UsageResponse {
  counts: { daily: number; monthly: number };
  perTool: { slug: string; name: string; operations: number; units: number }[];
  recent: { id: string; action: string; units_used: number; processing_status: string; created_at: string; tool: { slug: string; name: string } | null }[];
}

interface HistoryResponse {
  history: { id: string; action: string; unitsUsed: number; status: string; createdAt: string; tool: { slug: string; name: string } | null; metadata: Record<string, unknown> }[];
}

interface SavedResponse {
  saved: { savedId: string; tool: { id: string; slug: string; name: string; tagline: string; icon: string } }[];
}

interface SubscriptionResponse {
  plan: { slug: string; name: string; badge: string };
  limits: PlanLimits;
  subscription: Record<string, unknown> | null;
  subscriptions: Record<string, unknown>[];
  plans: { id: string; slug: string; name: string; monthly_price_cents: number; limits_json: string }[];
}

interface SecurityResponse {
  sessions: { id: string; ip: string | null; user_agent: string | null; created_at: string; expires_at: string; current: boolean }[];
}

async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: options?.body ? { "Content-Type": "application/json" } : undefined,
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body?.success === false) {
    throw new Error(body?.error?.message || "Request failed.");
  }
  return body.data as T;
}

const tabs: TabItem[] = [
  { id: "overview", label: "Overview", icon: "Home" },
  { id: "usage", label: "My Usage", icon: "Activity" },
  { id: "history", label: "History", icon: "History" },
  { id: "saved", label: "Saved Tools", icon: "Star" },
  { id: "subscription", label: "Subscription", icon: "CreditCard" },
  { id: "billing", label: "Billing", icon: "DollarSign" },
  { id: "profile", label: "Profile", icon: "User" },
  { id: "security", label: "Security", icon: "ShieldCheck" },
];

export function DashboardClient({ user }: { user: PublicUser }) {
  const router = useRouter();
  const [active, setActive] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [saved, setSaved] = useState<SavedResponse | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionResponse | null>(null);
  const [security, setSecurity] = useState<SecurityResponse | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, usageRes, historyRes, savedRes, subscriptionRes, securityRes] = await Promise.all([
        api<ProfileResponse>("/api/user/profile"),
        api<UsageResponse>("/api/user/usage"),
        api<HistoryResponse>("/api/user/history"),
        api<SavedResponse>("/api/user/saved-tools"),
        api<SubscriptionResponse>("/api/billing/subscription"),
        api<SecurityResponse>("/api/user/security"),
      ]);
      setProfile(profileRes);
      setUsage(usageRes);
      setHistory(historyRes);
      setSaved(savedRes);
      setSubscription(subscriptionRes);
      setSecurity(securityRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <div className="flex justify-center py-20"><Spinner className="h-7 w-7" /></div>;
  }
  if (error || !profile || !subscription) {
    return <Alert tone="error">{error || "Could not load dashboard."}</Alert>;
  }

  const limits = profile.limits;
  const currentPlanSlug = subscription.plan.slug;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="section-title">Dashboard</h1>
          <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">Welcome back, {profile.user.fullName}.</p>
        </div>
        <span className="badge-brand">{profile.plan.badge}</span>
      </div>

      <Tabs tabs={tabs} active={active} onChange={setActive} className="mb-6" />

      {active === "overview" ? (
        <OverviewTab profile={profile} usage={usage} subscription={subscription} onNavigate={setActive} />
      ) : null}
      {active === "usage" ? <UsageTab usage={usage} limits={limits} /> : null}
      {active === "history" ? <HistoryTab history={history} limits={limits} /> : null}
      {active === "saved" ? <SavedTab saved={saved} onChanged={load} /> : null}
      {active === "subscription" ? (
        <SubscriptionTab subscription={subscription} onChanged={load} onNavigate={setActive} />
      ) : null}
      {active === "billing" ? <BillingTab subscription={subscription} /> : null}
      {active === "profile" ? <ProfileTab user={profile.user} onChanged={load} /> : null}
      {active === "security" ? <SecurityTab security={security} onChanged={load} /> : null}
    </div>
  );
}

function OverviewTab({
  profile,
  usage,
  subscription,
  onNavigate,
}: {
  profile: ProfileResponse;
  usage: UsageResponse | null;
  subscription: SubscriptionResponse;
  onNavigate: (tab: string) => void;
}) {
  const limits = profile.limits;
  const isPaid = subscription.plan.slug !== "free";
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Current plan" value={profile.plan.name} icon="CreditCard" hint={isPaid ? "Paid subscription" : "Free plan"} />
        <Stat label="Daily operations" value={usage?.counts.daily ?? 0} icon="Activity" hint={`of ${limits.daily_operations}`} />
        <Stat label="Monthly operations" value={usage?.counts.monthly ?? 0} icon="BarChart3" hint={`of ${limits.monthly_operations}`} />
        <Stat label="Saved tools" value={profile.user.emailVerified ? "Verified" : "Unverified"} icon="Star" hint={profile.user.emailVerified ? "Email verified" : "Verify your email"} />      </div>

      <div className="card p-5">
        <h2 className="text-base font-semibold text-surface-900 dark:text-white">Usage this period</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <UsageMeter label="Daily operations" used={usage?.counts.daily ?? 0} limit={limits.daily_operations} />
          <UsageMeter label="Monthly operations" used={usage?.counts.monthly ?? 0} limit={limits.monthly_operations} />
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-surface-400">
          <span>File limit: {limits.max_file_mb} MB</span>
          <span>Batch files: {limits.batch_files}</span>
          <span>History: {limits.history_days} days</span>
        </div>
      </div>

      {!isPaid ? (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-brand-200 bg-brand-50/60 p-5 dark:border-brand-900 dark:bg-brand-950/30">
          <div>
            <h3 className="font-semibold text-surface-900 dark:text-white">Need more capacity?</h3>
            <p className="text-sm text-surface-500 dark:text-surface-400">Upgrade for larger files, batch processing and longer history.</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => onNavigate("subscription")}>View plans</button>
        </div>
      ) : null}

      <div className="card p-5">
        <h2 className="text-base font-semibold text-surface-900 dark:text-white">Recent activity</h2>
        {usage && usage.recent.length > 0 ? (
          <ul className="mt-3 divide-y divide-surface-200 dark:divide-surface-800">
            {usage.recent.slice(0, 6).map((item) => (
              <li key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-surface-700 dark:text-surface-200">{item.tool?.name || "Utility"} · {item.action}</span>
                <span className="text-xs text-surface-400">{new Date(item.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-surface-400">No activity yet. Try one of the tools.</p>
        )}
      </div>
    </div>
  );
}

function UsageTab({ usage, limits }: { usage: UsageResponse | null; limits: PlanLimits }) {
  if (!usage) return <EmptyState title="No usage data" />;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card p-5"><UsageMeter label="Daily operations" used={usage.counts.daily} limit={limits.daily_operations} /></div>
        <div className="card p-5"><UsageMeter label="Monthly operations" used={usage.counts.monthly} limit={limits.monthly_operations} /></div>
      </div>
      <div className="card p-5">
        <h2 className="text-base font-semibold text-surface-900 dark:text-white">Operations by tool</h2>
        {usage.perTool.length === 0 ? (
          <p className="mt-3 text-sm text-surface-400">You have not used any tools yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-200 text-left text-xs uppercase tracking-wide text-surface-400 dark:border-surface-800">
                  <th className="pb-2 pr-4 font-medium">Tool</th>
                  <th className="pb-2 pr-4 font-medium">Operations</th>
                  <th className="pb-2 font-medium">Units</th>
                </tr>
              </thead>
              <tbody>
                {usage.perTool.map((row) => (
                  <tr key={row.slug} className="border-b border-surface-100 last:border-0 dark:border-surface-800/60">
                    <td className="py-2.5 pr-4"><Link href={`/tools/${row.slug}`} className="link">{row.name}</Link></td>
                    <td className="py-2.5 pr-4">{row.operations}</td>
                    <td className="py-2.5">{row.units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function HistoryTab({ history, limits }: { history: HistoryResponse | null; limits: PlanLimits }) {
  if (!history || history.history.length === 0) {
    return <EmptyState icon="History" title="No processing history" children={`History is retained for ${limits.history_days} days on your plan.`} />;
  }
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-50 text-left text-xs uppercase tracking-wide text-surface-400 dark:bg-surface-900">
            <tr>
              <th className="px-4 py-3 font-medium">Tool</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">When</th>
            </tr>
          </thead>
          <tbody>
            {history.history.map((row) => (
              <tr key={row.id} className="border-t border-surface-100 dark:border-surface-800/60">
                <td className="px-4 py-3">{row.tool ? <Link href={`/tools/${row.tool.slug}`} className="link">{row.tool.name}</Link> : "—"}</td>
                <td className="px-4 py-3 capitalize">{row.action}</td>
                <td className="px-4 py-3">
                  <span className={clsx("badge", row.status === "success" ? "badge-accent" : row.status === "rejected" ? "badge-muted" : "badge bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300")}>{row.status}</span>
                </td>
                <td className="px-4 py-3 text-xs text-surface-400">{new Date(row.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SavedTab({ saved, onChanged }: { saved: SavedResponse | null; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!saved || saved.saved.length === 0) {
    return <EmptyState icon="Star" title="No saved tools" children="Save tools from any tool page to pin them here." />;
  }
  async function remove(toolId: string) {
    setBusy(toolId);
    setError(null);
    try {
      await api("/api/user/saved-tools", { method: "POST", body: JSON.stringify({ toolId }) });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove tool.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {saved.saved.map((item) => (
          <div key={item.savedId} className="card flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
              <ToolIcon name={item.tool.icon} className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <Link href={`/tools/${item.tool.slug}`} className="block truncate text-sm font-semibold text-surface-900 hover:text-brand-600 dark:text-white">{item.tool.name}</Link>
              <p className="truncate text-xs text-surface-400">{item.tool.tagline}</p>
            </div>
            <button type="button" className="btn-ghost btn-sm !px-2" disabled={busy === item.tool.id} onClick={() => void remove(item.tool.id)} aria-label="Remove">
              <ToolIcon name="X" className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function SubscriptionTab({
  subscription,
  onChanged,
  onNavigate,
}: {
  subscription: SubscriptionResponse;
  onChanged: () => Promise<void>;
  onNavigate: (tab: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const currentSlug = subscription.plan.slug;

  async function checkout(planSlug: string) {
    setBusy(planSlug);
    setError(null);
    try {
      const data = await api<{ mode: string; url: string | null; message: string }>("/api/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ planSlug }),
      });
      if (data.url) router.push(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout.");
    } finally {
      setBusy(null);
    }
  }

  async function cancel(atPeriodEnd: boolean) {
    if (!confirm(atPeriodEnd ? "Schedule cancellation at the end of the billing period?" : "Cancel the subscription immediately?")) return;
    setBusy("cancel");
    try {
      await api("/api/billing/subscription", { method: "DELETE", body: JSON.stringify({ atPeriodEnd }) });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel.");
    } finally {
      setBusy(null);
    }
  }

  async function portal() {
    setBusy("portal");
    try {
      const data = await api<{ url: string | null }>("/api/billing/portal", { method: "POST" });
      if (data.url) window.location.href = data.url;
      else setError("No billing portal is available for this account.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open billing portal.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-surface-500">Current plan</p>
          <p className="text-xl font-bold text-surface-900 dark:text-white">{subscription.plan.name}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary btn-sm" disabled={busy === "portal"} onClick={() => void portal()}>Billing portal</button>
          {currentSlug !== "free" ? (
            <button type="button" className="btn-danger btn-sm" disabled={busy === "cancel"} onClick={() => void cancel(true)}>Cancel plan</button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {subscription.plans.map((plan) => {
          const isCurrent = plan.slug === currentSlug;
          return (
            <div key={plan.id} className={clsx("card flex flex-col p-5", isCurrent && "ring-2 ring-brand-500")}>
              <h3 className="font-semibold text-surface-900 dark:text-white">{plan.name}</h3>
              <p className="mt-1 text-2xl font-bold text-surface-900 dark:text-white">${Math.round(plan.monthly_price_cents / 100)}<span className="text-sm font-medium text-surface-400">/mo</span></p>
              <ul className="mt-3 space-y-1.5 text-xs text-surface-500 dark:text-surface-400">
                <li>{JSON.parse(plan.limits_json).max_file_mb} MB files</li>
                <li>{JSON.parse(plan.limits_json).daily_operations} operations / day</li>
                <li>{JSON.parse(plan.limits_json).history_days} days history</li>
              </ul>
              <button
                type="button"
                disabled={isCurrent || busy === plan.slug}
                onClick={() => void checkout(plan.slug)}
                className={clsx("mt-4", isCurrent ? "btn-secondary" : "btn-primary")}
              >
                {isCurrent ? "Current plan" : busy === plan.slug ? "Redirecting…" : plan.slug === "free" ? "Downgrade" : "Upgrade"}
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-surface-400">
        Payments are processed by Stripe when configured. Without Stripe keys, UtilityHub runs a built-in demo billing mode.
      </p>
      <button type="button" className="link text-xs" onClick={() => onNavigate("billing")}>View billing history →</button>
    </div>
  );
}

function BillingTab({ subscription }: { subscription: SubscriptionResponse }) {
  const rows = subscription.subscriptions as Array<Record<string, unknown> & { plan?: { name?: string } | null }>;
  if (rows.length === 0) {
    return <EmptyState icon="DollarSign" title="No billing history" children="Your subscription invoices will appear here." />;
  }
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-50 text-left text-xs uppercase tracking-wide text-surface-400 dark:bg-surface-900">
            <tr>
              <th className="px-4 py-3 font-medium">Plan</th>
              <th className="px-4 py-3 font-medium">Provider</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Period</th>
              <th className="px-4 py-3 font-medium">Started</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row.id)} className="border-t border-surface-100 dark:border-surface-800/60">
                <td className="px-4 py-3 font-medium">{row.plan?.name || "—"}</td>
                <td className="px-4 py-3 capitalize">{String(row.provider || "—")}</td>
                <td className="px-4 py-3"><span className="badge badge-muted">{String(row.status)}</span></td>
                <td className="px-4 py-3 text-xs text-surface-400">
                  {row.current_period_start ? new Date(String(row.current_period_start)).toLocaleDateString() : "—"} → {row.current_period_end ? new Date(String(row.current_period_end)).toLocaleDateString() : "—"}
                </td>
                <td className="px-4 py-3 text-xs text-surface-400">{new Date(String(row.created_at)).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ProfileTab({ user, onChanged }: { user: PublicUser; onChanged: () => Promise<void> }) {
  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await api("/api/user/profile", { method: "PATCH", body: JSON.stringify({ fullName, email }) });
      setMessage({ tone: "success", text: "Profile saved." });
      await onChanged();
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not save profile." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card max-w-xl p-5">
      <h2 className="text-base font-semibold text-surface-900 dark:text-white">Profile settings</h2>
      {message ? <Alert tone={message.tone} className="mt-4">{message.text}</Alert> : null}
      <div className="mt-4 space-y-4">
        <div>
          <label className="label">Full name</label>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label">Email address</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
          {!user.emailVerified ? <p className="mt-1 text-xs text-amber-600">Your email is not verified.</p> : null}
        </div>
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void save()}>Save changes</button>
      </div>
    </div>
  );
}

function SecurityTab({ security, onChanged }: { security: SecurityResponse | null; onChanged: () => Promise<void> }) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function changePassword() {
    setBusy(true);
    setMessage(null);
    try {
      await api("/api/user/password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
      setMessage({ tone: "success", text: "Password updated. Other sessions were signed out." });
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not update password." });
    } finally {
      setBusy(false);
    }
  }

  async function logoutOthers() {
    try {
      await api("/api/user/security", { method: "DELETE" });
      await onChanged();
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not sign out other sessions." });
    }
  }

  async function deleteAccount() {
    const password = prompt("Enter your password to permanently delete your account:");
    if (!password) return;
    if (!confirm("This permanently deletes your account. Continue?")) return;
    try {
      await api("/api/user/account", { method: "DELETE", body: JSON.stringify({ password }) });
      router.push("/");
      router.refresh();
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not delete account." });
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card p-5">
        <h2 className="text-base font-semibold text-surface-900 dark:text-white">Change password</h2>
        {message ? <Alert tone={message.tone} className="mt-4">{message.text}</Alert> : null}
        <div className="mt-4 space-y-3">
          <div>
            <label className="label">Current password</label>
            <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="input" autoComplete="current-password" />
          </div>
          <div>
            <label className="label">New password</label>
            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input" autoComplete="new-password" />
          </div>
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void changePassword()}>Update password</button>
        </div>
      </div>

      <div className="space-y-6">
        <div className="card p-5">
          <h2 className="text-base font-semibold text-surface-900 dark:text-white">Active sessions</h2>
          <ul className="mt-3 space-y-2">
            {(security?.sessions || []).map((session) => (
              <li key={session.id} className="flex items-center justify-between rounded-lg border border-surface-200 px-3 py-2 text-sm dark:border-surface-700">
                <div>
                  <p className="font-medium text-surface-800 dark:text-surface-100">{session.current ? "This device" : (session.ip || "Unknown device")}</p>
                  <p className="text-xs text-surface-400">{new Date(session.created_at).toLocaleString()}</p>
                </div>
                {session.current ? <span className="badge-accent">Current</span> : null}
              </li>
            ))}
          </ul>
          <button type="button" className="btn-secondary btn-sm mt-4" onClick={() => void logoutOthers()}>Sign out other sessions</button>
        </div>

        <div className="card border-red-200 p-5 dark:border-red-900">
          <h2 className="text-base font-semibold text-red-700 dark:text-red-300">Delete account</h2>
          <p className="mt-1 text-sm text-surface-500">Permanently remove your account and personal data.</p>
          <button type="button" className="btn-danger btn-sm mt-3" onClick={() => void deleteAccount()}>Delete my account</button>
        </div>
      </div>
    </div>
  );
}
