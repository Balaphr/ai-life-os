import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ToolCardGrid } from "@/components/tool-card";
import { ToolWorkspace } from "@/components/tools/workspace";
import { ToolIcon } from "@/components/icons";
import { getDbCategories, getDbToolBySlug, getDbTools } from "@/lib/tools/service";
import { CATEGORY_DEFINITIONS, getRelatedDefinitions } from "@/lib/tools/registry";
import { getSessionUser, toPublicUser } from "@/lib/session";
import { getEntitlement } from "@/lib/plans";
import { checkUsage, getSavedToolIds } from "@/lib/usage";
import { faqJsonLd, pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return CATEGORY_DEFINITIONS.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = CATEGORY_DEFINITIONS.find((item) => item.slug === slug);
  if (category) {
    return pageMetadata(`${category.name} — UtilityHub`, category.description, `/tools/${category.slug}`);
  }
  const tool = getDbToolBySlug(slug);
  if (!tool) return { title: "Tool not found" };
  return pageMetadata(`${tool.name} — Free Online ${tool.categoryName} Utility`, tool.description, `/tools/${tool.slug}`);
}

export default async function ToolOrCategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = CATEGORY_DEFINITIONS.find((item) => item.slug === slug);
  if (category) return <CategoryView category={category} />;
  return <ToolView slug={slug} />;
}

function CategoryView({ category }: { category: (typeof CATEGORY_DEFINITIONS)[number] }) {
  const tools = getDbTools().filter((tool) => tool.enabled && tool.categorySlug === category.slug);
  const allCategories = getDbCategories();
  return (
    <div className="container-x py-10">
      <Breadcrumbs
        items={[
          { name: "Home", href: "/" },
          { name: "All Tools", href: "/tools" },
          { name: category.name, href: `/tools/${category.slug}` },
        ]}
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title">{category.name}</h1>
          <p className="mt-2 max-w-2xl text-sm text-surface-500 dark:text-surface-400">{category.description}</p>
        </div>
        <span className="badge-brand">{tools.length} tools</span>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/tools" className="badge border border-surface-200 px-3 py-1.5 text-surface-600 dark:border-surface-700 dark:text-surface-300">
          All tools
        </Link>
        {allCategories.map((item) => (
          <Link
            key={item.id}
            href={`/tools/${item.slug}`}
            className={
              item.slug === category.slug
                ? "badge border border-brand-500 bg-brand-50 px-3 py-1.5 text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                : "badge border border-surface-200 px-3 py-1.5 text-surface-600 dark:border-surface-700 dark:text-surface-300"
            }
          >
            {item.name}
          </Link>
        ))}
      </div>

      <div className="mt-8">
        {tools.length === 0 ? (
          <p className="card p-8 text-center text-sm text-surface-500">No tools are published in this category yet.</p>
        ) : (
          <ToolCardGrid tools={tools} categoryName={category.name} />
        )}
      </div>
    </div>
  );
}

async function ToolView({ slug }: { slug: string }) {
  const tool = getDbToolBySlug(slug);
  if (!tool || !tool.enabled) notFound();

  const session = await getSessionUser();
  const user = session?.user ?? null;
  const entitlement = getEntitlement(user?.id ?? null);
  const quota = user ? checkUsage(user.id, entitlement) : null;
  const saved = user ? getSavedToolIds(user.id).includes(tool.id) : false;
  const related = getRelatedDefinitions(tool.slug);

  return (
    <div className="container-x py-10">
      <Breadcrumbs
        items={[
          { name: "Home", href: "/" },
          { name: "All Tools", href: "/tools" },
          { name: tool.categoryName, href: `/tools/${tool.categorySlug}` },
          { name: tool.name, href: `/tools/${tool.slug}` },
        ]}
      />
      {tool.faq.length > 0 ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(tool.faq)) }} />
      ) : null}
      <ToolWorkspace
        tool={tool}
        user={
          user
            ? toPublicUser(user)
            : null
        }
        quota={quota}
        limits={entitlement.limits}
        planName={entitlement.plan.name}
        saved={saved}
        related={related}
      />
      <div className="mt-8 flex items-center gap-2 text-sm text-surface-400">
        <ToolIcon name="ShieldCheck" className="h-4 w-4 text-emerald-500" />
        Files are processed locally in your browser where possible. See our{" "}
        <Link href="/privacy" className="link">privacy policy</Link>.
      </div>
    </div>
  );
}
