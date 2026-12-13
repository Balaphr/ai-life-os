"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Alert, EmptyState, Spinner, Stat, Tabs, Toggle } from "@/components/ui";
import { ToolIcon } from "@/components/icons";
import type { TabItem } from "@/components/ui";

interface Overview {
  totals: {
    totalUsers: number;
    newUsers: number;
    activeSubscriptions: number;
    paidUsers: number;
    freeUsers: number;
    mrr: number;
    toolUsage: number;
    failedPayments: number;
    pastDue: number;
    enabledTools: number;
  };
  recentUsers: { id: string; email: string; full_name: string; status: string; created_at: string }[];
  topTools: { name: string; operations: number }[];
}

interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
  email_verified: number;
  created_at: string;
  last_login_at: string | null;
  subscription_status: string | null;
  plan_name: string | null;
}

interface AdminTool {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  description: string;
  enabled: boolean;
  premiumOnly: boolean;
  sortOrder: number;
  operations: number;
}

interface AdminSubscription {
  id: string;
  email: string;
  full_name: string;
  provider: string;
  status: string;
  current_period_end: string | null;
  plan?: { name?: string; monthly_price_cents?: number } | null;
}

interface AdminUsage {
  byTool: { slug: string; name: string; operations: number; units: number; errors: number }[];
  byDay: { day: string; operations: number }[];
  byPlan: { plan: string | null; operations: number }[];
}

interface AdminSettings {
  site: { name: string; tagline: string; description: string; heroHeadline: string; heroSubtext: string; supportEmail: string; maintenanceMode: boolean };
  limits: { maxUploadMb: number; tempRetentionMinutes: number };
  email: { from: string };
}

interface AuditRow {
  id: string;
  actor_user_id: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  created_at: string;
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
  { id: "overview", label: "Overview", icon: "BarChart3" },
  { id: "users", label: "Users", icon: "Users" },
  { id: "tools", label: "Tools", icon: "Wrench" },
  { id: "subscriptions", label: "Subscriptions", icon: "CreditCard" },
  { id: "usage", label: "Usage", icon: "Activity" },
  { id: "settings", label: "Settings", icon: "Settings" },
  { id: "audit", label: "Audit log", icon: "History" },
];

export function AdminClient({ adminEmail }: { adminEmail: string }) {
  const [active, setActive] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [tools, setTools] = useState<AdminTool[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [usage, setUsage] = useState<AdminUsage | null>(null);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [audit, setAudit] = useState<AuditRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overviewRes, usersRes, toolsRes, subscriptionsRes, usageRes, settingsRes, auditRes] = await Promise.all([
        api<Overview>("/api/admin/overview"),
        api<{ users: AdminUser[] }>("/api/admin/users?limit=100"),
        api<{ tools: AdminTool[] }>("/api/admin/tools"),
        api<{ subscriptions: AdminSubscription[] }>("/api/admin/subscriptions"),
        api<AdminUsage>("/api/admin/usage"),
        api<{ settings: AdminSettings }>("/api/admin/settings"),
        api<{ audit: AuditRow[] }>("/api/admin/audit"),
      ]);
      setOverview(overviewRes);
      setUsers(usersRes.users);
      setTools(toolsRes.tools);
      setSubscriptions(subscriptionsRes.subscriptions);
      setUsage(usageRes);
      setSettings(settingsRes.settings);
      setAudit(auditRes.audit);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load admin data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <div className="flex justify-center py-20"><Spinner className="h-7 w-7" /></div>;
  if (error) return <Alert tone="error">{error}</Alert>;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="section-title">Admin dashboard</h1>
          <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">Signed in as {adminEmail}.</p>
        </div>
        <span className="badge-accent">Administrator</span>
      </div>
      <Tabs tabs={tabs} active={active} onChange={setActive} className="mb-6" />

      {active === "overview" && overview ? <OverviewTab overview={overview} onNavigate={setActive} /> : null}
      {active === "users" ? <UsersTab users={users} adminEmail={adminEmail} onChanged={load} /> : null}
      {active === "tools" ? <ToolsTab tools={tools} onChanged={load} /> : null}
      {active === "subscriptions" ? <SubscriptionsTab subscriptions={subscriptions} /> : null}
      {active === "usage" && usage ? <UsageTab usage={usage} /> : null}
      {active === "settings" && settings ? <SettingsTab settings={settings} onChanged={load} /> : null}
      {active === "audit" ? <AuditTab audit={audit} /> : null}
    </div>
  );
}

function OverviewTab({ overview, onNavigate }: { overview: Overview; onNavigate: (tab: string) => void }) {
  const totals = overview.totals;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total users" value={totals.totalUsers} icon="Users" hint={`${totals.newUsers} new in 30 days`} />
        <Stat label="Active subscriptions" value={totals.activeSubscriptions} icon="CreditCard" hint={`${totals.paidUsers} paid users`} />
        <Stat label="Monthly recurring revenue" value={`$${totals.mrr.toFixed(2)}`} icon="DollarSign" hint={`${totals.freeUsers} free users`} />
        <Stat label="Tool operations (30d)" value={totals.toolUsage} icon="Activity" hint={`${totals.failedPayments} failed webhook events`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-surface-900 dark:text-white">Top tools</h2>
            <button type="button" className="link text-xs" onClick={() => onNavigate("usage")}>Details</button>
          </div>
          <ul className="mt-3 space-y-2">
            {overview.topTools.map((tool) => (
              <li key={tool.name} className="flex items-center justify-between text-sm">
                <span className="text-surface-700 dark:text-surface-200">{tool.name}</span>
                <span className="font-medium">{tool.operations}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-surface-900 dark:text-white">Newest users</h2>
            <button type="button" className="link text-xs" onClick={() => onNavigate("users")}>Manage</button>
          </div>
          <ul className="mt-3 space-y-2">
            {overview.recentUsers.map((user) => (
              <li key={user.id} className="flex items-center justify-between text-sm">
                <span className="min-w-0 truncate text-surface-700 dark:text-surface-200">{user.full_name} · {user.email}</span>
                <span className={clsx("badge", user.status === "active" ? "badge-accent" : "badge-muted")}>{user.status}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function UsersTab({ users, adminEmail, onChanged }: { users: AdminUser[]; adminEmail: string; onChanged: () => Promise<void> }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = q
    ? users.filter((user) => user.email.toLowerCase().includes(q.toLowerCase()) || user.full_name.toLowerCase().includes(q.toLowerCase()))
    : users;

  async function setStatus(user: AdminUser, status: "active" | "suspended") {
    setBusy(user.id);
    setError(null);
    try {
      await api(`/api/admin/users/${user.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update user.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search users by name or email…" className="input max-w-md" aria-label="Search users" />
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-50 text-left text-xs uppercase tracking-wide text-surface-400 dark:bg-surface-900">
              <tr>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Joined</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id} className="border-t border-surface-100 dark:border-surface-800/60">
                  <td className="px-4 py-3">
                    <p className="font-medium text-surface-900 dark:text-white">{user.full_name}</p>
                    <p className="text-xs text-surface-400">{user.email}</p>
                  </td>
                  <td className="px-4 py-3">{user.plan_name || <span className="text-surface-400">Free</span>}</td>
                  <td className="px-4 py-3">
                    <span className={clsx("badge", user.status === "active" ? "badge-accent" : user.status === "suspended" ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300" : "badge-muted")}>{user.status}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-surface-400">{new Date(user.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    {user.email === adminEmail ? (
                      <span className="text-xs text-surface-400">You</span>
                    ) : user.status === "active" ? (
                      <button type="button" className="btn-secondary btn-sm" disabled={busy === user.id} onClick={() => void setStatus(user, "suspended")}>Suspend</button>
                    ) : (
                      <button type="button" className="btn-secondary btn-sm" disabled={busy === user.id} onClick={() => void setStatus(user, "active")}>Activate</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ToolsTab({ tools, onChanged }: { tools: AdminTool[]; onChanged: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminTool | null>(null);
  const [creating, setCreating] = useState(false);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState({ name: "", slug: "", description: "", categoryId: "" });

  useEffect(() => {
    api<{ categories: { id: string; name: string }[] }>("/api/tools/categories")
      .then((data) => setCategories(data.categories))
      .catch(() => setCategories([]));
  }, []);

  async function update(id: string, patch: Record<string, unknown>) {
    setBusy(id);
    setError(null);
    try {
      await api(`/api/admin/tools/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update tool.");
    } finally {
      setBusy(null);
    }
  }

  async function create() {
    setError(null);
    try {
      await api("/api/admin/tools", { method: "POST", body: JSON.stringify({ ...form, enabled: true, premiumOnly: false }) });
      setCreating(false);
      setForm({ name: "", slug: "", description: "", categoryId: "" });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create tool.");
    }
  }

  return (
    <div className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex justify-end">
        <button type="button" className="btn-primary btn-sm" onClick={() => setCreating((v) => !v)}>{creating ? "Close" : "New tool"}</button>
      </div>

      {creating ? (
        <div className="card space-y-3 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
            </div>
          <div>
            <label className="label">Slug</label>
            <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="input" placeholder="my-new-tool" />
          </div>
          <div>
            <label className="label">Category</label>
            <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="input">
              <option value="">Select a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={3} />
          </div>
          <button type="button" className="btn-primary btn-sm" onClick={() => void create()}>Create tool</button>
        </div>
      ) : null}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-50 text-left text-xs uppercase tracking-wide text-surface-400 dark:bg-surface-900">
              <tr>
                <th className="px-4 py-3 font-medium">Tool</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Enabled</th>
                <th className="px-4 py-3 font-medium">Premium</th>
                <th className="px-4 py-3 font-medium">Operations</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tools.map((tool) => (
                <tr key={tool.id} className="border-t border-surface-100 dark:border-surface-800/60">
                  <td className="px-4 py-3">
                    <Link href={`/tools/${tool.slug}`} className="font-medium text-surface-900 hover:text-brand-600 dark:text-white">{tool.name}</Link>
                    <p className="text-xs text-surface-400">/{tool.slug}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{tool.categoryName}</td>
                  <td className="px-4 py-3">
                    <Toggle checked={tool.enabled} onChange={(value) => void update(tool.id, { enabled: value })} label={`Enable ${tool.name}`} />
                  </td>
                  <td className="px-4 py-3">
                    <Toggle checked={tool.premiumOnly} onChange={(value) => void update(tool.id, { premiumOnly: value })} label={`Premium ${tool.name}`} />
                  </td>
                  <td className="px-4 py-3">{tool.operations}</td>
                  <td className="px-4 py-3">
                    <button type="button" className="btn-secondary btn-sm" onClick={() => setEditing(editing?.id === tool.id ? null : tool)}>Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing ? (
        <div className="card space-y-3 p-5">
          <h3 className="font-semibold text-surface-900 dark:text-white">Edit {editing.name}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Name</label>
              <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Sort order</label>
              <input type="number" value={editing.sortOrder} onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="input" rows={3} />
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-primary btn-sm" disabled={busy === editing.id} onClick={() => void update(editing.id, { name: editing.name, description: editing.description, sortOrder: editing.sortOrder }).then(() => setEditing(null))}>Save</button>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SubscriptionsTab({ subscriptions }: { subscriptions: AdminSubscription[] }) {
  const [status, setStatus] = useState("all");
  const filtered = status === "all" ? subscriptions : subscriptions.filter((row) => row.status === status);
  const statuses = ["all", "active", "trialing", "past_due", "canceled", "incomplete"];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {statuses.map((item) => (
          <button key={item} type="button" onClick={() => setStatus(item)} className={clsx("badge border px-3 py-1.5 text-xs", status === item ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300" : "border-surface-200 text-surface-600 dark:border-surface-700 dark:text-surface-300")}>
            {item}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? <EmptyState icon="CreditCard" title="No subscriptions" /> : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-50 text-left text-xs uppercase tracking-wide text-surface-400 dark:bg-surface-900">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Provider</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Period end</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="border-t border-surface-100 dark:border-surface-800/60">
                    <td className="px-4 py-3">
                      <p className="font-medium">{row.full_name}</p>
                      <p className="text-xs text-surface-400">{row.email}</p>
                    </td>
                    <td className="px-4 py-3">{row.plan?.name || "—"}</td>
                    <td className="px-4 py-3 capitalize">{row.provider}</td>
                    <td className="px-4 py-3"><span className="badge badge-muted">{row.status}</span></td>
                    <td className="px-4 py-3 text-xs text-surface-400">{row.current_period_end ? new Date(row.current_period_end).toLocaleDateString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function UsageTab({ usage }: { usage: AdminUsage }) {
  const maxDay = Math.max(1, ...usage.byDay.map((row) => row.operations));
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card p-5">
        <h2 className="text-base font-semibold text-surface-900 dark:text-white">Operations by tool</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-200 text-left text-xs uppercase tracking-wide text-surface-400 dark:border-surface-800">
                <th className="pb-2 pr-3 font-medium">Tool</th>
                <th className="pb-2 pr-3 font-medium">Ops</th>
                <th className="pb-2 pr-3 font-medium">Units</th>
                <th className="pb-2 font-medium">Errors</th>
              </tr>
            </thead>
            <tbody>
              {usage.byTool.map((row) => (
                <tr key={row.slug} className="border-b border-surface-100 last:border-0 dark:border-surface-800/60">
                  <td className="py-2.5 pr-3">{row.name}</td>
                  <td className="py-2.5 pr-3">{row.operations}</td>
                  <td className="py-2.5 pr-3">{row.units}</td>
                  <td className="py-2.5">{row.errors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card p-5">
        <h2 className="text-base font-semibold text-surface-900 dark:text-white">Last 14 days</h2>
        <div className="mt-4 space-y-2">
          {usage.byDay.map((row) => (
            <div key={row.day} className="flex items-center gap-3 text-xs">
              <span className="w-20 shrink-0 text-surface-400">{row.day}</span>
              <div className="h-4 flex-1 overflow-hidden rounded bg-surface-100 dark:bg-surface-800">
                <div className="h-full rounded bg-brand-500" style={{ width: `${(row.operations / maxDay) * 100}%` }} />
              </div>
              <span className="w-10 text-right font-medium">{row.operations}</span>
            </div>
          ))}
        </div>
        <h3 className="mt-6 text-sm font-semibold text-surface-900 dark:text-white">By plan</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {usage.byPlan.map((row) => (
            <li key={row.plan || "free"} className="flex justify-between">
              <span className="text-surface-500">{row.plan || "Free / guest"}</span>
              <span className="font-medium">{row.operations}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SettingsTab({ settings, onChanged }: { settings: AdminSettings; onChanged: () => Promise<void> }) {
  const [form, setForm] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await api("/api/admin/settings", { method: "PATCH", body: JSON.stringify(form) });
      setMessage({ tone: "success", text: "Settings saved." });
      await onChanged();
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not save settings." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card max-w-3xl p-5">
      <h2 className="text-base font-semibold text-surface-900 dark:text-white">Website settings</h2>
      {message ? <Alert tone={message.tone} className="mt-4">{message.text}</Alert> : null}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Site name</label>
          <input value={form.site.name} onChange={(e) => setForm({ ...form, site: { ...form.site, name: e.target.value } })} className="input" />
        </div>
        <div>
          <label className="label">Tagline</label>
          <input value={form.site.tagline} onChange={(e) => setForm({ ...form, site: { ...form.site, tagline: e.target.value } })} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Description</label>
          <textarea value={form.site.description} onChange={(e) => setForm({ ...form, site: { ...form.site, description: e.target.value } })} className="input" rows={2} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Hero headline</label>
          <input value={form.site.heroHeadline} onChange={(e) => setForm({ ...form, site: { ...form.site, heroHeadline: e.target.value } })} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Hero supporting text</label>
          <textarea value={form.site.heroSubtext} onChange={(e) => setForm({ ...form, site: { ...form.site, heroSubtext: e.target.value } })} className="input" rows={2} />
        </div>
        <div>
          <label className="label">Support email</label>
          <input type="email" value={form.site.supportEmail} onChange={(e) => setForm({ ...form, site: { ...form.site, supportEmail: e.target.value } })} className="input" />
        </div>
        <div>
          <label className="label">From address</label>
          <input type="email" value={form.email.from} onChange={(e) => setForm({ ...form, email: { ...form.email, from: e.target.value } })} className="input" />
        </div>
        <div>
          <label className="label">Max upload (MB)</label>
          <input type="number" min={1} value={form.limits.maxUploadMb} onChange={(e) => setForm({ ...form, limits: { ...form.limits, maxUploadMb: Number(e.target.value) } })} className="input" />
        </div>
        <div>
          <label className="label">Temporary file retention (minutes)</label>
          <input type="number" min={5} value={form.limits.tempRetentionMinutes} onChange={(e) => setForm({ ...form, limits: { ...form.limits, tempRetentionMinutes: Number(e.target.value) } })} className="input" />
        </div>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <Toggle checked={form.site.maintenanceMode} onChange={(value) => setForm({ ...form, site: { ...form.site, maintenanceMode: value } })} label="Maintenance mode" />
        Maintenance mode
      </label>
      <button type="button" className="btn-primary mt-5" disabled={busy} onClick={() => void save()}>Save settings</button>
      <p className="mt-3 text-xs text-surface-400">Stripe, email provider and security secrets are configured through environment variables.</p>
    </div>
  );
}

function AuditTab({ audit }: { audit: AuditRow[] }) {
  if (audit.length === 0) return <EmptyState icon="History" title="No audit entries" />;
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-50 text-left text-xs uppercase tracking-wide text-surface-400 dark:bg-surface-900">
            <tr>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Target</th>
              <th className="px-4 py-3 font-medium">When</th>
            </tr>
          </thead>
          <tbody>
            {audit.map((row) => (
              <tr key={row.id} className="border-t border-surface-100 dark:border-surface-800/60">
                <td className="px-4 py-3 font-medium">{row.action}</td>
                <td className="px-4 py-3 text-xs text-surface-400">{row.target_type || "—"}/{row.target_id || "—"}</td>
                <td className="px-4 py-3 text-xs text-surface-400">{new Date(row.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminToolIcon({ name }: { name: string }) {
  return <ToolIcon name={name} className="h-4 w-4" />;
}
