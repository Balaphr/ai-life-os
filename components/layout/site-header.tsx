"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { Menu, Search, X } from "lucide-react";
import { ToolIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import type { PublicUser } from "@/lib/types";

export interface HeaderNavLink {
  href: string;
  label: string;
}

export function SiteHeader({
  user,
  planName,
  nav,
  siteName,
}: {
  user: PublicUser | null;
  planName: string;
  nav: HeaderNavLink[];
  siteName: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/tools?q=${encodeURIComponent(q)}` : "/tools");
    setOpen(false);
  }

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-surface-200/80 bg-white/85 backdrop-blur dark:border-surface-800 dark:bg-surface-950/85">
      <div className="container-x flex h-16 items-center gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${siteName} home`}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <ToolIcon name="Combine" className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-tight text-surface-900 dark:text-white">{siteName}</span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Primary">
          {nav.map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                    : "text-surface-600 hover:bg-surface-100 hover:text-surface-900 dark:text-surface-300 dark:hover:bg-surface-800 dark:hover:text-white"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <form onSubmit={onSearch} className="ml-auto hidden w-full max-w-xs items-center md:flex" role="search">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools…"
              className="input !pl-9"
              aria-label="Search tools"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <ThemeToggle />
          {user ? (
            <>
              {user.role === "admin" ? (
                <Link href="/admin" className="btn-ghost btn-sm hidden sm:inline-flex">
                  Admin
                </Link>
              ) : null}
              <Link href="/dashboard" className="hidden items-center gap-2 sm:flex" aria-label="Dashboard">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
                  {user.fullName.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden text-sm font-medium text-surface-700 md:block dark:text-surface-200">
                  {user.fullName}
                </span>
                <span className="badge-brand">{planName}</span>
              </Link>
              <button type="button" onClick={logout} className="btn-secondary btn-sm">
                Log out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost btn-sm">
                Log in
              </Link>
              <Link href="/register" className="btn-primary btn-sm">
                Get Started
              </Link>
            </>
          )}
          <button
            type="button"
            className="btn-ghost btn-sm !px-2.5 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-surface-200 bg-white px-4 py-4 lg:hidden dark:border-surface-800 dark:bg-surface-950">
          <form onSubmit={onSearch} className="mb-3 md:hidden" role="search">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tools…"
                className="input !pl-9"
                aria-label="Search tools"
              />
            </div>
          </form>
          <div className="flex flex-col gap-1">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={clsx(
                  "rounded-lg px-3 py-2 text-sm font-medium",
                  pathname.startsWith(item.href)
                    ? "bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                    : "text-surface-700 hover:bg-surface-100 dark:text-surface-200 dark:hover:bg-surface-800"
                )}
              >
                {item.label}
              </Link>
            ))}
            {user ? (
              <>
                {user.role === "admin" ? (
                  <Link
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-surface-700 hover:bg-surface-100 dark:text-surface-200 dark:hover:bg-surface-800"
                  >
                    Admin
                  </Link>
                ) : null}
                <Link
                  href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-surface-700 hover:bg-surface-100 dark:text-surface-200 dark:hover:bg-surface-800"
                >
                  Dashboard
                </Link>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </header>
  );
}
