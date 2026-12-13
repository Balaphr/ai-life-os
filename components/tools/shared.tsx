"use client";

import { useRef, useState, type ChangeEvent, type ComponentType, type DragEvent, type ReactNode } from "react";
import clsx from "clsx";
import { Download, FileText, Trash2, Upload } from "lucide-react";
import { formatBytes, downloadBlob } from "@/lib/client-utils";
import { CopyButton } from "@/components/ui";
import type { DbTool } from "@/lib/tools/service";
import type { PlanLimits, PublicUser } from "@/lib/types";
import type { UsageCheck } from "@/lib/usage";

export type NotifyTone = "success" | "error" | "info";

export interface ToolRuntime {
  tool: DbTool;
  limits: PlanLimits;
  user: PublicUser | null;
  quota: UsageCheck | null;
  /** True when this tool runs server-side (requires an account and quota). */
  serverProcessing: boolean;
  notify: (message: string, tone?: NotifyTone) => void;
  logAction: (
    action: string,
    units?: number,
    metadata?: Record<string, unknown>
  ) => Promise<{ ok: boolean; check: UsageCheck | null }>;
  /**
   * Upload files to the server processing endpoint. Returns a download URL
   * for the produced file, or null when the request failed (the message is
   * already shown to the user).
   */
  processOnServer: (files: File[], options: Record<string, unknown>) => Promise<{
    downloadUrl: string;
    filename: string;
    size: number;
    blob: Blob;
  } | null>;
}

export async function serverProcessRequest(
  slug: string,
  files: File[],
  options: Record<string, unknown>
): Promise<{ ok: true; downloadUrl: string; filename: string; size: number } | { ok: false; message: string }> {
  try {
    const form = new FormData();
    for (const file of files) form.append("files", file, file.name);
    form.append("options", JSON.stringify(options));
    const response = await fetch(`/api/tools/${encodeURIComponent(slug)}/process`, {
      method: "POST",
      body: form,
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body?.success === false) {
      return { ok: false, message: body?.error?.message || "Server processing failed." };
    }
    const data = body?.data as { downloadUrl: string; filename: string; size: number };
    return { ok: true, downloadUrl: data.downloadUrl, filename: data.filename, size: data.size };
  } catch {
    return { ok: false, message: "Could not reach the server. Please try again." };
  }
}

export async function fetchBlob(url: string): Promise<Blob | null> {
  try {
    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) return null;
    return await response.blob();
  } catch {
    return null;
  }
}

export type ToolComponent = ComponentType<ToolRuntime>;

export function ToolSection({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-surface-900 dark:text-white">{title}</h2>
          {description ? <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function Dropzone({
  accept,
  multiple = false,
  maxFiles,
  maxSizeMb,
  files,
  onChange,
  label = "Drag & drop files here, or click to browse",
  hint,
  disabled,
}: {
  accept: string;
  multiple?: boolean;
  maxFiles?: number;
  maxSizeMb?: number;
  files: File[];
  onChange: (files: File[]) => void;
  label?: string;
  hint?: string;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validate(incoming: File[]): { valid: File[]; error: string | null } {
    const limit = maxFiles ?? (multiple ? 20 : 1);
    const next = multiple ? [...files, ...incoming] : incoming.slice(0, 1);
    if (next.length > limit) {
      return { valid: files, error: `You can upload up to ${limit} file${limit === 1 ? "" : "s"}.` };
    }
    const accepted = accept.split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
    for (const file of next) {
      const ext = `.${file.name.split(".").pop()?.toLowerCase()}`;
      const mime = file.type.toLowerCase();
      const matches = accepted.some((a) => a === ext || a === mime || (a.startsWith(".") && ext === a));
      if (accept !== "*" && accepted.length > 0 && !matches) {
        return { valid: files, error: `"${file.name}" is not a supported file type.` };
      }
      if (maxSizeMb && file.size > maxSizeMb * 1024 * 1024) {
        return { valid: files, error: `"${file.name}" is ${formatBytes(file.size)}, above the ${maxSizeMb} MB limit.` };
      }
    }
    return { valid: next, error: null };
  }

  function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const result = validate(Array.from(list));
    setError(result.error);
    if (result.valid !== files) onChange(result.valid);
  }

  function onInput(event: ChangeEvent<HTMLInputElement>) {
    handleFiles(event.target.files);
    event.target.value = "";
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragOver(false);
    if (disabled) return;
    handleFiles(event.dataTransfer.files);
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={clsx(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
          dragOver
            ? "border-brand-500 bg-brand-50 dark:bg-brand-950/40"
            : "border-surface-300 bg-surface-50 hover:border-brand-400 dark:border-surface-700 dark:bg-surface-900/60",
          disabled && "cursor-not-allowed opacity-60"
        )}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-brand-600 shadow-sm dark:bg-surface-800 dark:text-brand-400">
          <Upload className="h-5 w-5" />
        </span>
        <p className="text-sm font-medium text-surface-700 dark:text-surface-200">{label}</p>
        {hint ? <p className="text-xs text-surface-400 dark:text-surface-500">{hint}</p> : null}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={onInput}
          className="sr-only"
          aria-label={label}
        />
      </div>
      {error ? <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p> : null}

      {files.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${index}`}
              className="flex items-center gap-3 rounded-lg border border-surface-200 bg-white px-3 py-2 dark:border-surface-700 dark:bg-surface-900"
            >
              <FileText className="h-4 w-4 shrink-0 text-brand-500" />
              <span className="min-w-0 flex-1 truncate text-sm text-surface-700 dark:text-surface-200">{file.name}</span>
              <span className="shrink-0 text-xs text-surface-400">{formatBytes(file.size)}</span>
              <button
                type="button"
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                className="shrink-0 rounded-md p-1 text-surface-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                aria-label={`Remove ${file.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function OutputResult({
  blob,
  filename,
  onReset,
  children,
}: {
  blob: Blob;
  filename: string;
  onReset?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300">
          <FileText className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-surface-900 dark:text-white">{filename}</p>
          <p className="text-xs text-surface-500 dark:text-surface-400">{formatBytes(blob.size)}</p>
        </div>
        <button type="button" className="btn-primary btn-sm" onClick={() => downloadBlob(blob, filename)}>
          <Download className="h-3.5 w-3.5" /> Download
        </button>
        {onReset ? (
          <button type="button" className="btn-secondary btn-sm" onClick={onReset}>
            Reset
          </button>
        ) : null}
      </div>
      {children}
    </div>
  );
}

export function ResultText({
  value,
  onReset,
  placeholder = "Your result will appear here.",
}: {
  value: string;
  onReset?: () => void;
  placeholder?: string;
}) {
  return (
    <div className="rounded-xl border border-surface-200 bg-surface-50 p-4 dark:border-surface-700 dark:bg-surface-900/60">
      <pre className="max-h-80 whitespace-pre-wrap break-words font-mono text-sm text-surface-800 dark:text-surface-100">
        {value || placeholder}
      </pre>
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyMini text={value} />
        {onReset ? (
          <button type="button" className="btn-secondary btn-sm" onClick={onReset}>
            Clear
          </button>
        ) : null}
      </div>
    </div>
  );
}

function CopyMini({ text }: { text: string }) {
  if (!text) return null;
  return <CopyButton text={text} label="Copy result" className="btn-secondary btn-sm" />;
}
