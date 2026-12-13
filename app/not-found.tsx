import Link from "next/link";
import { ToolIcon } from "@/components/icons";

export default function NotFound() {
  return (
    <div className="container-x flex flex-col items-center gap-5 py-24 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950">
        <ToolIcon name="Search" className="h-8 w-8" />
      </span>
      <h1 className="text-3xl font-bold text-surface-900 dark:text-white">Page not found</h1>
      <p className="max-w-md text-sm text-surface-500 dark:text-surface-400">
        The page you are looking for does not exist or has been moved. Browse the full library of tools instead.
      </p>
      <div className="flex gap-3">
        <Link href="/tools" className="btn-primary">Explore Tools</Link>
        <Link href="/" className="btn-secondary">Back home</Link>
      </div>
    </div>
  );
}
