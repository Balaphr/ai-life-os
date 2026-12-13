"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import clsx from "clsx";
import { ToolIcon } from "./icons";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx("h-4 w-4 animate-spin", className)} aria-label="Loading" />;
}

export function Alert({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "success" | "warning" | "error";
  children: ReactNode;
  className?: string;
}) {
  const tones: Record<string, string> = {
    info: "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-900 dark:bg-brand-950/60 dark:text-brand-200",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200",
    warning: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200",
    error: "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200",
  };
  return (
    <div className={clsx("rounded-lg border px-4 py-3 text-sm", tones[tone], className)} role="status">
      {children}
    </div>
  );
}

export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button type="button" onClick={copy} className={clsx("btn-secondary btn-sm", className)}>
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : label}
    </button>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: string;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-surface-600 dark:text-surface-300">{label}</p>
        {icon ? <ToolIcon name={icon} className="h-5 w-5 text-brand-500" /> : null}
      </div>
      <p className="mt-2 text-2xl font-bold text-surface-900 dark:text-white">{value}</p>
      {hint ? <p className="mt-1 text-xs text-surface-500 dark:text-surface-400">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({ icon = "Inbox", title, children }: { icon?: string; title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-2 p-10 text-center">
      <ToolIcon name={icon} className="h-8 w-8 text-surface-300 dark:text-surface-600" />
      <p className="text-base font-semibold text-surface-800 dark:text-surface-100">{title}</p>
      {children ? <div className="text-sm text-surface-500 dark:text-surface-400">{children}</div> : null}
    </div>
  );
}

export function ProgressBar({ value, max, tone = "brand" }: { value: number; max: number; tone?: "brand" | "accent" }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-200 dark:bg-surface-800">
      <div
        className={clsx("h-full rounded-full transition-all", tone === "accent" ? "bg-emerald-500" : "bg-brand-500")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function UsageMeter({ used, limit, label }: { used: number; limit: number; label: string }) {
  const unlimited = limit <= 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-surface-600 dark:text-surface-300">{label}</span>
        <span className="text-surface-500 dark:text-surface-400">
          {used} / {unlimited ? "∞" : limit}
        </span>
      </div>
      <ProgressBar value={used} max={unlimited ? Math.max(used, 1) : limit} tone={unlimited ? "accent" : "brand"} />
    </div>
  );
}

export interface TabItem {
  id: string;
  label: string;
  icon?: string;
}

export function Tabs({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-wrap gap-1 rounded-xl border border-surface-200 bg-surface-100/60 p-1 dark:border-surface-800 dark:bg-surface-900", className)}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={clsx(
            "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            active === tab.id
              ? "bg-white text-surface-900 shadow-sm dark:bg-surface-800 dark:text-white"
              : "text-surface-600 hover:text-surface-900 dark:text-surface-300 dark:hover:text-white"
          )}
        >
          {tab.icon ? <ToolIcon name={tab.icon} className="h-4 w-4" /> : null}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
        checked ? "bg-brand-600" : "bg-surface-300 dark:bg-surface-700"
      )}
    >
      <span
        className={clsx(
          "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
          checked ? "translate-x-6" : "translate-x-1"
        )}
      />
    </button>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint ? <p className="mt-1 text-xs text-surface-500 dark:text-surface-400">{hint}</p> : null}
    </div>
  );
}
