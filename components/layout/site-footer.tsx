import Link from "next/link";
import { ToolIcon } from "@/components/icons";
import { getAllToolDefinitions, CATEGORY_DEFINITIONS } from "@/lib/tools/registry";

export function SiteFooter({ siteName, tagline }: { siteName: string; tagline: string }) {
  const tools = getAllToolDefinitions();
  const popular = ["pdf-merge", "image-compressor", "word-counter", "json-formatter", "unit-converter", "uuid-generator"]
    .map((slug) => tools.find((t) => t.slug === slug))
    .filter((t) => Boolean(t));

  return (
    <footer className="mt-20 border-t border-surface-200 bg-white dark:border-surface-800 dark:bg-surface-950">
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <ToolIcon name="Combine" className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold text-surface-900 dark:text-white">{siteName}</span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-surface-500 dark:text-surface-400">{tagline}</p>
          <p className="mt-4 max-w-sm text-xs text-surface-400 dark:text-surface-500">
            All utilities run locally in your browser where possible. Your files never leave your device.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-surface-900 dark:text-white">Categories</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {CATEGORY_DEFINITIONS.map((cat) => (
              <li key={cat.slug}>
                <Link href={`/tools/${cat.slug}`} className="text-surface-500 hover:text-brand-600 dark:text-surface-400 dark:hover:text-brand-400">
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-surface-900 dark:text-white">Popular Tools</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {popular.map((tool) => (
              <li key={tool!.slug}>
                <Link href={`/tools/${tool!.slug}`} className="text-surface-500 hover:text-brand-600 dark:text-surface-400 dark:hover:text-brand-400">
                  {tool!.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-surface-900 dark:text-white">Company</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/about" className="text-surface-500 hover:text-brand-600 dark:text-surface-400 dark:hover:text-brand-400">About Us</Link></li>
            <li><Link href="/contact" className="text-surface-500 hover:text-brand-600 dark:text-surface-400 dark:hover:text-brand-400">Contact Us</Link></li>
            <li><Link href="/pricing" className="text-surface-500 hover:text-brand-600 dark:text-surface-400 dark:hover:text-brand-400">Pricing</Link></li>
            <li><Link href="/faq" className="text-surface-500 hover:text-brand-600 dark:text-surface-400 dark:hover:text-brand-400">FAQ</Link></li>
            <li><Link href="/privacy" className="text-surface-500 hover:text-brand-600 dark:text-surface-400 dark:hover:text-brand-400">Privacy Policy</Link></li>
            <li><Link href="/terms" className="text-surface-500 hover:text-brand-600 dark:text-surface-400 dark:hover:text-brand-400">Terms & Conditions</Link></li>
            <li><Link href="/cookies" className="text-surface-500 hover:text-brand-600 dark:text-surface-400 dark:hover:text-brand-400">Cookie Policy</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-surface-200 py-6 dark:border-surface-800">
        <div className="container-x flex flex-col items-center justify-between gap-3 text-xs text-surface-400 sm:flex-row dark:text-surface-500">
          <p>© {new Date().getFullYear()} {siteName}. All rights reserved.</p>
          <p>Your Everyday Digital Toolbox.</p>
        </div>
      </div>
    </footer>
  );
}
