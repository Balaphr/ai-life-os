import Link from "next/link";
import clsx from "clsx";
import { ToolIcon } from "@/components/icons";
import type { ToolDefinition } from "@/lib/types";

export function ToolCard({ tool, categoryName }: { tool: ToolDefinition; categoryName?: string }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="card group flex flex-col gap-3 p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg dark:hover:border-brand-800"
    >
      <div className="flex items-start justify-between">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-950 dark:text-brand-300">
          <ToolIcon name={tool.icon} className="h-5 w-5" />
        </span>
        {tool.premiumOnly ? <span className="badge-accent">Premium</span> : null}
      </div>
      <div>
        <h3 className="font-semibold text-surface-900 dark:text-white">{tool.name}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-surface-500 dark:text-surface-400">{tool.tagline}</p>
      </div>
      <div className="mt-auto flex items-center justify-between">
        {categoryName ? <span className="badge-muted">{categoryName}</span> : <span />}
        <span className="text-xs font-medium text-brand-600 opacity-0 transition-opacity group-hover:opacity-100 dark:text-brand-400">
          Open tool →
        </span>
      </div>
    </Link>
  );
}

export function ToolCardGrid({ tools, categoryName }: { tools: ToolDefinition[]; categoryName?: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {tools.map((tool) => (
        <ToolCard key={tool.slug} tool={tool} categoryName={categoryName} />
      ))}
    </div>
  );
}

export function toolCardTone(index: number): string {
  return clsx(index % 3 === 0 && "bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300");
}
