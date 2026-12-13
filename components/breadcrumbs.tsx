import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { BreadcrumbItem } from "@/lib/seo";

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-surface-500 dark:text-surface-400">
        {items.map((item, index) => (
          <li key={item.href} className="flex items-center gap-1">
            {index > 0 ? <ChevronRight className="h-3.5 w-3.5 text-surface-300 dark:text-surface-600" /> : null}
            {index === items.length - 1 ? (
              <span className="font-medium text-surface-700 dark:text-surface-200" aria-current="page">
                {item.name}
              </span>
            ) : (
              <Link href={item.href} className="hover:text-brand-600 hover:underline dark:hover:text-brand-400">
                {item.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
