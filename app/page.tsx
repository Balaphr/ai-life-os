import Link from "next/link";
import { ToolIcon } from "@/components/icons";
import { HeroSearch } from "@/components/hero-search";
import { ToolCardGrid } from "@/components/tool-card";
import { getDbTools } from "@/lib/tools/service";
import { getAllToolDefinitions, CATEGORY_DEFINITIONS } from "@/lib/tools/registry";
import { getPlans } from "@/lib/plans";
import { softwareSourceJsonLd } from "@/lib/seo";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "UtilityHub — Free Online PDF, Image, Text, Developer & Calculator Tools",
  "Access powerful online tools for PDFs, images, text, development and everyday calculations. Fast, simple and available anywhere.",
  "/"
);

const whyFeatures = [
  { icon: "Zap", title: "Fast by design", text: "Utilities run in your browser with instant results and no waiting rooms." },
  { icon: "ShieldCheck", title: "Private by default", text: "Files are processed locally on your device and never uploaded unnecessarily." },
  { icon: "Users", title: "No signup required", text: "Start using every free tool immediately. Create an account only if you want history." },
  { icon: "Gauge", title: "Built for performance", text: "Lean pages, code-split utilities and responsive layouts on any screen." },
  { icon: "Layers", title: "One toolbox", text: "PDF, image, text, developer and calculator tools live together in one place." },
  { icon: "BadgeCheck", title: "Reliable output", text: "Every utility is tested against real files and edge-case inputs." },
];

const faqs = [
  { q: "Is UtilityHub free?", a: "Yes. Every tool has a free tier with generous limits. Paid plans add higher limits, batch processing and history." },
  { q: "Do my files leave my device?", a: "No. PDF, image, text and developer tools process your data locally in the browser. Nothing is uploaded to a server." },
  { q: "Do I need to create an account?", a: "No account is required for free tools. Register to track usage, save tools and access higher limits." },
  { q: "Which tools are available?", a: "PDF merge, split, rotate and reorder, image resize, compress, crop and convert, text utilities, developer utilities, calculators and unit converters." },
  { q: "Is there an API?", a: "API access is included on the Agency plan. See the pricing page for details." },
];

export default function HomePage() {
  const tools = getDbTools().filter((t) => t.enabled);
  const plans = getPlans();
  const definitions = getAllToolDefinitions();
  const popularSlugs = ["pdf-merge", "image-compressor", "word-counter", "json-formatter", "unit-converter", "slug-generator", "image-resizer", "text-diff"];
  const popular = popularSlugs
    .map((slug) => definitions.find((t) => t.slug === slug))
    .filter((t): t is (typeof definitions)[number] => Boolean(t));
  const recent = [...definitions].sort((a, b) => b.sortOrder - a.sortOrder).slice(0, 6);
  const categoryCounts = new Map<string, number>();
  for (const tool of tools) categoryCounts.set(tool.categorySlug, (categoryCounts.get(tool.categorySlug) || 0) + 1);

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSourceJsonLd()) }} />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-surface-200 bg-white dark:border-surface-800 dark:bg-surface-950">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,var(--color-brand-100)_0%,transparent_100%)] opacity-70 dark:bg-[radial-gradient(60%_50%_at_50%_0%,var(--color-brand-950)_0%,transparent_100%)]" />
        <div className="container-x relative py-16 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <span className="badge-brand">
              <ToolIcon name="Sparkles" className="h-3.5 w-3.5" />
              {tools.length} free online utilities
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-surface-900 sm:text-5xl dark:text-white">
              Everything You Need. <span className="text-brand-600 dark:text-brand-400">One Simple Platform.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base text-surface-500 sm:text-lg dark:text-surface-400">
              Access powerful online tools for PDFs, images, text, development and everyday calculations. Fast, simple and available anywhere.
            </p>
            <HeroSearch />
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link href="/tools" className="btn-primary">
                Explore Tools
              </Link>
              <Link href="/pricing" className="btn-secondary">
                View Pricing
              </Link>
            </div>
            <dl className="mx-auto mt-10 grid max-w-lg grid-cols-3 gap-4 text-center">
              <div>
                <dt className="text-xs text-surface-400 dark:text-surface-500">Utilities</dt>
                <dd className="text-2xl font-bold text-surface-900 dark:text-white">{tools.length}</dd>
              </div>
              <div>
                <dt className="text-xs text-surface-400 dark:text-surface-500">Cost to start</dt>
                <dd className="text-2xl font-bold text-surface-900 dark:text-white">$0</dd>
              </div>
              <div>
                <dt className="text-xs text-surface-400 dark:text-surface-500">Uploads needed</dt>
                <dd className="text-2xl font-bold text-surface-900 dark:text-white">None</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Popular tools */}
      <section className="container-x py-16">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="section-title">Popular Tools</h2>
            <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">The utilities our visitors use most often.</p>
          </div>
          <Link href="/tools" className="hidden text-sm font-medium text-brand-600 hover:underline sm:block dark:text-brand-400">
            View all {tools.length} tools →
          </Link>
        </div>
        <ToolCardGrid tools={popular} />
      </section>

      {/* Categories */}
      <section className="border-y border-surface-200 bg-white py-16 dark:border-surface-800 dark:bg-surface-900/40">
        <div className="container-x">
          <h2 className="section-title">Browse by Category</h2>
          <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">Find the right tool by task.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { slug: "pdf", icon: "FileText", blurb: "Merge, split, rotate and convert documents." },
              { slug: "image", icon: "Images", blurb: "Resize, compress, crop and convert images." },
              { slug: "text", icon: "Type", blurb: "Count, clean, compare and transform text." },
              { slug: "developer", icon: "Braces", blurb: "Format, encode, hash and generate values." },
              { slug: "calculator", icon: "Calculator", blurb: "Calculate percentages and convert units." },
            ].map((cat) => {
              const meta = CATEGORY_DEFINITIONS.find((d) => d.slug === cat.slug);
              return (
                <Link key={cat.slug} href={`/tools/${cat.slug}`} className="card group flex flex-col gap-3 p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 dark:hover:border-brand-800">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-950 dark:text-brand-300">
                    <ToolIcon name={cat.icon} className="h-5 w-5" />
                  </span>
                  <h3 className="font-semibold text-surface-900 dark:text-white">{meta ? meta.name : cat.slug}</h3>
                  <p className="text-sm text-surface-500 dark:text-surface-400">{cat.blurb}</p>
                  <span className="mt-auto text-xs font-medium text-surface-400 dark:text-surface-500">
                    {categoryCounts.get(cat.slug) || 0} tools →
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recently added */}
      <section className="container-x py-16">
        <h2 className="section-title">Recently Added Tools</h2>
        <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">Newest additions to the toolbox.</p>
        <div className="mt-8">
          <ToolCardGrid tools={recent} />
        </div>
      </section>

      {/* Why */}
      <section className="border-y border-surface-200 bg-white py-16 dark:border-surface-800 dark:bg-surface-900/40">
        <div className="container-x">
          <h2 className="section-title text-center">Why UtilityHub?</h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-sm text-surface-500 dark:text-surface-400">
            A fast, private and dependable toolbox for everyday digital work.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {whyFeatures.map((feature) => (
              <div key={feature.title} className="card p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
                  <ToolIcon name={feature.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-semibold text-surface-900 dark:text-white">{feature.title}</h3>
                <p className="mt-1.5 text-sm text-surface-500 dark:text-surface-400">{feature.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section className="container-x py-16">
        <div className="card grid gap-6 p-8 sm:grid-cols-[auto_1fr] sm:items-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300">
            <ToolIcon name="ShieldCheck" className="h-7 w-7" />
          </span>
          <div>
            <h2 className="text-xl font-bold text-surface-900 dark:text-white">Privacy and security built in</h2>
            <p className="mt-2 max-w-3xl text-sm text-surface-500 dark:text-surface-400">
              Utilities run client-side wherever practical, so your documents and images stay on your device. Accounts use salted scrypt password hashing,
              HTTP-only session cookies, rate limiting and server-side authorization. Temporary server files expire automatically within one hour.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {["Client-side processing", "Salted scrypt hashing", "HTTP-only cookies", "Rate limiting", "Temporary file cleanup"].map((item) => (
                <span key={item} className="badge-accent">{item}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing preview */}
      <section className="border-y border-surface-200 bg-white py-16 dark:border-surface-800 dark:bg-surface-900/40">
        <div className="container-x">
          <h2 className="section-title text-center">Simple, honest pricing</h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-sm text-surface-500 dark:text-surface-400">
            Start free. Upgrade when you need more capacity.
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {plans.filter((p) => ["free", "pro", "agency"].includes(p.slug)).map((plan) => (
              <div key={plan.slug} className={`card flex flex-col p-6 ${plan.slug === "pro" ? "ring-2 ring-brand-500" : ""}`}>
                <h3 className="font-semibold text-surface-900 dark:text-white">{plan.name}</h3>
                <p className="mt-2 text-3xl font-bold text-surface-900 dark:text-white">
                  ${Math.round(plan.monthly_price_cents / 100)}
                  <span className="text-sm font-medium text-surface-400">/month</span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-surface-500 dark:text-surface-400">
                  <li>{plan.slug === "free" ? "Up to 10 MB files" : plan.slug === "pro" ? "Up to 50 MB files" : "Up to 200 MB files"}</li>
                  <li>{plan.slug === "free" ? "20 operations / day" : plan.slug === "pro" ? "600 operations / day" : "10,000 operations / day"}</li>
                  <li>{plan.slug === "free" ? "7-day history" : plan.slug === "pro" ? "90-day history" : "API access"}</li>
                </ul>
                <Link href="/pricing" className={`mt-6 ${plan.slug === "pro" ? "btn-primary" : "btn-secondary"}`}>
                  {plan.slug === "free" ? "Start free" : "Choose plan"}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="container-x py-16">
        <h2 className="section-title text-center">Frequently Asked Questions</h2>
        <div className="mx-auto mt-8 max-w-3xl space-y-3">
          {faqs.map((faq) => (
            <details key={faq.q} className="card group p-5 open:ring-1 open:ring-brand-200 dark:open:ring-brand-900">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-surface-900 dark:text-white">
                {faq.q}
                <ToolIcon name="ChevronDown" className="h-4 w-4 text-surface-400 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-sm text-surface-500 dark:text-surface-400">{faq.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link href="/faq" className="btn-secondary">Read all FAQs</Link>
        </div>
      </section>

      {/* CTA */}
      <section className="container-x pb-20">
        <div className="rounded-3xl bg-brand-600 px-6 py-12 text-center text-white">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to get things done?</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-brand-100">
            Jump straight into any of the {tools.length} utilities — no account required.
          </p>
          <Link href="/tools" className="mt-6 inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-brand-700 shadow-sm hover:bg-brand-50">
            Explore Tools
          </Link>
        </div>
      </section>
    </div>
  );
}
