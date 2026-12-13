import { Breadcrumbs } from "@/components/breadcrumbs";
import { ToolsDirectory } from "@/components/tools-directory";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "All Tools — PDF, Image, Text, Developer & Calculator Utilities",
  "Browse every UtilityHub utility: PDF tools, image tools, text tools, developer tools and calculators.",
  "/tools"
);

export default async function ToolsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const initialQuery = typeof params.q === "string" ? params.q : "";
  return (
    <div className="container-x py-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "All Tools", href: "/tools" }]} />
      <h1 className="section-title">All Tools</h1>
      <p className="mt-2 max-w-2xl text-sm text-surface-500 dark:text-surface-400">
        Search and filter the full UtilityHub library. Every tool works instantly in your browser — no installs required.
      </p>
      <div className="mt-8">
        <ToolsDirectory initialQuery={initialQuery} />
      </div>
    </div>
  );
}
