"use client";

import { useCallback, useMemo, useState } from "react";
import clsx from "clsx";
import { Save, ShieldCheck, Star, X } from "lucide-react";
import { ToolIcon } from "@/components/icons";
import { ToolCard } from "@/components/tool-card";
import { UsageMeter } from "@/components/ui";
import type { ToolDefinition, PlanLimits, PublicUser } from "@/lib/types";
import type { UsageCheck } from "@/lib/usage";
import type { DbTool } from "@/lib/tools/service";
import { getToolComponent } from "./index";
import { fetchBlob, serverProcessRequest, type NotifyTone, type ToolRuntime } from "./shared";
import { isServerProcessable } from "@/lib/server-tools";
import { useEffect } from "react";

interface WorkspaceProps {
  tool: DbTool;
  user: PublicUser | null;
  quota: UsageCheck | null;
  limits: PlanLimits;
  planName: string;
  saved: boolean;
  related: ToolDefinition[];
}

export function ToolWorkspace({ tool, user, quota, limits, planName, saved: initialSaved, related }: WorkspaceProps) {
  const [toasts, setToasts] = useState<{ id: number; message: string; tone: NotifyTone }[]>([]);
  const [saved, setSaved] = useState(initialSaved);
  const [saving, setSaving] = useState(false);
  const [quotaState, setQuotaState] = useState<UsageCheck | null>(quota);

  const notify = useCallback((message: string, tone: NotifyTone = "info") => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, message, tone }]);
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4500);
  }, []);

  const logAction = useCallback(
    async (action: string, units = 1, metadata: Record<string, unknown> = {}) => {
      try {
        const response = await fetch(`/api/tools/${tool.slug}/usage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, units, metadata }),
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok || body?.success === false) {
          notify(body?.error?.message || "Usage limit reached", "error");
          return { ok: false, check: null };
        }
        const check = body?.data?.check as UsageCheck | null;
        if (check) setQuotaState(check);
        return { ok: true, check };
      } catch {
        // Offline tolerance: browser-side tools keep working without a server round-trip.
        return { ok: true, check: null };
      }
    },
    [notify, tool.slug]
  );

  async function toggleSave() {
    if (!user) {
      notify("Log in to save tools to your account.", "info");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/user/saved-tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolId: tool.id }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || body?.success === false) throw new Error(body?.error?.message || "Could not save tool");
      setSaved(Boolean(body?.data?.saved));
      notify(body?.data?.saved ? "Tool saved to your dashboard." : "Tool removed from saved tools.", "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save tool", "error");
    } finally {
      setSaving(false);
    }
  }

  const serverProcessing = isServerProcessable(tool);

  const processOnServer = useCallback(
    async (files: File[], options: Record<string, unknown>) => {
      const result = await serverProcessRequest(tool.slug, files, options);
      if (!result.ok) {
        notify(result.message, "error");
        return null;
      }
      const blob = await fetchBlob(result.downloadUrl);
      if (!blob) {
        notify("Processing finished, but the download could not be loaded. Please try again.", "error");
        return null;
      }
      notify("Done! Your file is ready to download.", "success");
      void logAction("process", 1, { tool: tool.slug, server: true, files: files.length });
      return { downloadUrl: result.downloadUrl, filename: result.filename, size: result.size, blob };
    },
    [logAction, notify, tool.slug]
  );

  const runtime: ToolRuntime = useMemo(
    () => ({ tool, limits, user, quota: quotaState, serverProcessing, notify, logAction, processOnServer }),
    [tool, limits, user, quotaState, serverProcessing, notify, logAction, processOnServer]
  );

  // Warn once when a server-side tool is opened by a guest (server processing needs an account).
  useEffect(() => {
    if (serverProcessing && !user) {
      notify("This tool runs on our secure servers, so please log in to process files.", "info");
    }
  }, [serverProcessing, user, notify]);

  const Component = getToolComponent(tool.slug);

  return (
    <div className="space-y-8">
      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
              <ToolIcon name={tool.icon} className="h-7 w-7" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-surface-900 dark:text-white">{tool.name}</h1>
              <p className="mt-1 max-w-2xl text-sm text-surface-500 dark:text-surface-400">{tool.tagline}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void toggleSave()}
            disabled={saving}
            className={clsx("btn-sm", saved ? "btn-primary" : "btn-secondary")}
          >
            <Save className="h-3.5 w-3.5" />
            {saved ? "Saved" : "Save tool"}
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-surface-200 p-4 dark:border-surface-700">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-surface-500 dark:text-surface-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Your plan
            </p>
            <p className="text-sm font-semibold text-surface-900 dark:text-white">{user ? planName : "Guest (Free)"}</p>
            <p className="text-xs text-surface-400">File limit {limits.max_file_mb} MB · up to {limits.batch_files} files</p>
          </div>
          <div className="rounded-xl border border-surface-200 p-4 dark:border-surface-700">
            <UsageMeter
              label="Daily operations"
              used={quotaState?.dailyUsed ?? 0}
              limit={limits.daily_operations}
            />
          </div>
          <div className="rounded-xl border border-surface-200 p-4 dark:border-surface-700">
            <UsageMeter
              label="Monthly operations"
              used={quotaState?.monthlyUsed ?? 0}
              limit={limits.monthly_operations}
            />
          </div>
        </div>
        {user ? null : (
          <p className="mt-3 text-xs text-surface-400 dark:text-surface-500">
            You are using UtilityHub as a guest. Free tools work without an account; limits are enforced locally in your browser.
          </p>
        )}
      </div>

      <Component {...runtime} />

      {tool.instructions.length > 0 ? (
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-surface-900 dark:text-white">How to use this tool</h2>
          <ol className="mt-4 space-y-3">
            {tool.instructions.map((step, index) => (
              <li key={index} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-600 dark:bg-brand-950 dark:text-brand-300">
                  {index + 1}
                </span>
                <span className="text-sm text-surface-600 dark:text-surface-300">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {tool.examples.length > 0 ? (
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-surface-900 dark:text-white">Examples</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {tool.examples.map((example) => (
              <div key={example.label} className="rounded-xl border border-surface-200 p-4 dark:border-surface-700">
                <p className="text-xs font-medium uppercase tracking-wide text-brand-600 dark:text-brand-400">{example.label}</p>
                <p className="mt-1 font-mono text-xs text-surface-600 dark:text-surface-300">{example.value}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {tool.faq.length > 0 ? (
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-surface-900 dark:text-white">Frequently asked questions</h2>
          <div className="mt-4 space-y-2">
            {tool.faq.map((item) => (
              <details key={item.q} className="group rounded-lg border border-surface-200 px-4 py-3 dark:border-surface-700">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-surface-800 dark:text-surface-100">
                  {item.q}
                  <ToolIcon name="ChevronDown" className="h-4 w-4 text-surface-400 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-surface-900 dark:text-white">
            <Star className="h-4 w-4 text-brand-500" /> Related tools
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ToolCard key={item.slug} tool={item} categoryName={tool.categoryName} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={clsx(
              "pointer-events-auto flex items-start gap-2 rounded-xl border px-4 py-3 text-sm shadow-lg",
              toast.tone === "error" && "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
              toast.tone === "success" && "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
              toast.tone === "info" && "border-brand-200 bg-white text-surface-800 dark:border-brand-900 dark:bg-surface-900 dark:text-surface-100"
            )}
          >
            <span className="flex-1">{toast.message}</span>
            <button type="button" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))} aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
