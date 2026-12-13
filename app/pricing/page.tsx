import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ToolIcon } from "@/components/icons";
import { getPlans } from "@/lib/plans";
import { getSettings } from "@/lib/settings";
import { pageMetadata } from "@/lib/seo";
import { planFeatures } from "@/lib/site";

export const metadata: Metadata = pageMetadata(
  "Pricing",
  "Simple UtilityHub pricing: start free, upgrade for higher limits, batch processing, history and API access.",
  "/pricing"
);

export default function PricingPage() {
  const plans = getPlans();
  const settings = getSettings();
  const faqs = [
    { q: "Can I try a paid plan before paying?", a: "Yes. Every paid plan starts with the same features as Free, and you can upgrade or downgrade at any time from the dashboard." },
    { q: "How does the Free plan work?", a: "Free includes access to the basic tools with daily and monthly operation limits, a 10 MB file limit and 7-day history. No card is required." },
    { q: "What payment methods are supported?", a: "Card payments are processed securely by Stripe. Your card details never touch UtilityHub servers." },
    { q: "Can I cancel anytime?", a: "Yes. Cancel from the dashboard and your plan stays active until the end of the billing period." },
    { q: "Do you offer annual billing?", a: "Annual billing is planned after launch. Monthly billing is available at launch." },
    { q: "Is there an API?", a: "API access is included on the Agency plan, with documentation and keys available from the dashboard." },
  ];

  return (
    <div className="container-x py-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Pricing", href: "/pricing" }]} />
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="section-title">Pricing that scales with you</h1>
        <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">
          Start free and upgrade when you need more capacity. Every plan includes access to all {settings.site.name} utilities.
        </p>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {plans.map((plan) => {
          const features = planFeatures[plan.slug] || [];
          const highlighted = plan.slug === "pro";
          return (
            <div key={plan.id} className={clsx("card flex flex-col p-5", highlighted && "ring-2 ring-brand-500")}>
              {highlighted ? <span className="badge-brand mb-3 self-start">Most popular</span> : null}
              <h2 className="font-semibold text-surface-900 dark:text-white">{plan.name}</h2>
              <p className="mt-2 text-3xl font-bold text-surface-900 dark:text-white">
                ${Math.round(plan.monthly_price_cents / 100)}
                <span className="text-sm font-medium text-surface-400">/month</span>
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-surface-500 dark:text-surface-400">
                {features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <ToolIcon name="Check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    {feature}
                  </li>
                ))}
              </ul>
              <Link
                href={plan.slug === "free" ? "/register" : "/dashboard"}
                className={clsx("mt-5", highlighted ? "btn-primary" : "btn-secondary")}
              >
                {plan.slug === "free" ? "Start free" : "Choose plan"}
              </Link>
            </div>
          );
        })}
      </div>

      <div className="mx-auto mt-16 max-w-3xl">
        <h2 className="section-title text-center">Pricing FAQ</h2>
        <div className="mt-6 space-y-3">
          {faqs.map((faq) => (
            <details key={faq.q} className="card p-5">
              <summary className="cursor-pointer text-sm font-semibold text-surface-900 dark:text-white">{faq.q}</summary>
              <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
