"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function HeroSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/tools?q=${encodeURIComponent(q)}` : "/tools");
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto mt-8 w-full max-w-2xl" role="search">
      <div className="flex items-center gap-2 rounded-2xl border border-surface-200 bg-white p-2 shadow-lg shadow-surface-900/5 dark:border-surface-700 dark:bg-surface-900">
        <Search className="ml-2 h-5 w-5 shrink-0 text-surface-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for a tool, e.g. merge PDF or image compressor…"
          className="w-full bg-transparent py-2 text-sm text-surface-900 outline-none placeholder:text-surface-400 dark:text-white"
          aria-label="Search tools"
          autoFocus={autoFocus}
        />
        <button type="submit" className="btn-primary shrink-0">
          Search
        </button>
      </div>
      <p className="mt-3 text-center text-xs text-surface-400 dark:text-surface-500">
        Try &ldquo;word counter&rdquo;, &ldquo;json formatter&rdquo; or &ldquo;unit converter&rdquo;
      </p>
    </form>
  );
}
