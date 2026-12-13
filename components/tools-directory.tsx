"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import clsx from "clsx";
import { ToolCard } from "@/components/tool-card";
import { EmptyState, Spinner } from "@/components/ui";
import { CATEGORY_DEFINITIONS } from "@/lib/tools/registry";
import type { ToolDefinition } from "@/lib/types";

interface DirectoryTool extends ToolDefinition {
  id: string;
  enabled: boolean;
  categoryName: string;
  categorySlug: string;
}

export function ToolsDirectory({ initialQuery = "" }: { initialQuery?: string }) {
  const [tools, setTools] = useState<DirectoryTool[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<string>("all");

  useEffect(() => {
    let active = true;
    fetch("/api/tools")
      .then(async (res) => {
        if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error?.message || "Failed to load tools");
        const body = await res.json();
        if (active) setTools(body.data.tools);
      })
      .catch((err) => active && setError(err instanceof Error ? err.message : "Failed to load tools"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const terms = q ? q.split(/\s+/) : [];
    return tools.filter((tool) => {
      if (category !== "all" && tool.categorySlug !== category) return false;
      if (terms.length === 0) return true;
      const haystack = [tool.name, tool.tagline, tool.description, ...tool.keywords].join(" ").toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [tools, query, category]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tool of tools) map.set(tool.categorySlug, (map.get(tool.categorySlug) || 0) + 1);
    return map;
  }, [tools]);

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools by name or keyword…"
            className="input !pl-9"
            aria-label="Search tools"
          />
        </div>
        <p className="text-sm text-surface-500 dark:text-surface-400" aria-live="polite">
          {loading ? "Loading tools…" : `${filtered.length} of ${tools.length} tools`}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={clsx("badge border px-3 py-1.5", category === "all" ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300" : "border-surface-200 text-surface-600 dark:border-surface-700 dark:text-surface-300")}
        >
          All ({tools.length})
        </button>
        {CATEGORY_DEFINITIONS.map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => setCategory(cat.slug)}
            className={clsx("badge border px-3 py-1.5", category === cat.slug ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300" : "border-surface-200 text-surface-600 dark:border-surface-700 dark:text-surface-300")}
          >
            {cat.name} ({counts.get(cat.slug) || 0})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-16 flex justify-center"><Spinner className="h-6 w-6" /></div>
      ) : error ? (
        <div className="mt-10"><EmptyState icon="AlertTriangle" title="Could not load tools">{error}</EmptyState></div>
      ) : filtered.length === 0 ? (
        <div className="mt-10">
          <EmptyState icon="Search" title="No tools found">
            Try a different search term or category.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} categoryName={tool.categoryName} />
          ))}
        </div>
      )}
    </div>
  );
}
