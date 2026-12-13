import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DemoCheckout } from "@/components/demo-checkout";
import { Alert } from "@/components/ui";
import { getPlanBySlug } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("Checkout", "Complete your UtilityHub subscription.", "/checkout/demo", {
  robots: { index: false, follow: false },
});

export default async function DemoCheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const slug = typeof params.plan === "string" ? params.plan : "";
  const plan = getPlanBySlug(slug);
  return (
    <div className="container-x flex flex-col items-center py-16">
      <div className="w-full max-w-lg">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Pricing", href: "/pricing" }, { name: "Checkout", href: "/checkout/demo" }]} />
      </div>
      {plan && plan.slug !== "free" ? (
        <DemoCheckout planSlug={plan.slug} planName={plan.name} price={Math.round(plan.monthly_price_cents / 100)} />
      ) : (
        <Alert tone="error">Please choose a valid paid plan.</Alert>
      )}
    </div>
  );
}
