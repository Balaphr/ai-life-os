import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { pageMetadata } from "@/lib/seo";
import { getAllToolDefinitions } from "@/lib/tools/registry";

export const metadata: Metadata = pageMetadata("Frequently Asked Questions", "Answers to common questions about UtilityHub tools, accounts, billing and privacy.", "/faq");

const sections = [
  {
    title: "General",
    faqs: [
      { q: "What is UtilityHub?", a: "UtilityHub is an online platform that bundles everyday digital utilities — PDF, image, text, developer and calculator tools — into one fast, consistent interface." },
      { q: "Do I need an account?", a: "No. All free utilities work without an account. Registration is optional and unlocks usage tracking, saved tools and higher limits." },
      { q: "Which devices are supported?", a: "UtilityHub works in modern desktop, tablet and mobile browsers. There is no app to install." },
      { q: "How many tools are there?", a: "The launch includes 25 fully functional utilities across five categories." },
    ],
  },
  {
    title: "Privacy & security",
    faqs: [
      { q: "Are my files uploaded to your servers?", a: "For most utilities, no. PDF, image, text and developer tools run locally in your browser, so your files never leave your device. Server-side processing is only used for optional advanced operations and temporary files are deleted automatically." },
      { q: "How are passwords stored?", a: "Passwords are hashed with salted scrypt and never stored in plaintext." },
      { q: "How do you handle sessions?", a: "Sessions use HTTP-only, SameSite cookies with a limited lifetime. You can sign out other sessions from the security settings." },
      { q: "Do you sell my data?", a: "No. We do not sell personal data. See the Privacy Policy for details." },
    ],
  },
  {
    title: "Accounts & billing",
    faqs: [
      { q: "How do I upgrade my plan?", a: "Log in, open the dashboard and choose Subscription. Pick a plan to start checkout." },
      { q: "Can I cancel my subscription?", a: "Yes. Cancel from the dashboard and your plan remains active until the end of the billing period." },
      { q: "What happens if a payment fails?", a: "We retry the payment and notify you. If the issue persists, the subscription moves to a past-due state and you can update your payment method from the billing portal." },
      { q: "Can I get a refund?", a: "Please contact support within 14 days of a charge if you believe a refund is warranted. We review every request individually." },
      { q: "How do I delete my account?", a: "Open the dashboard, go to Security and choose Delete account. You will be asked to confirm with your password." },
    ],
  },
];

export default function FaqPage() {
  const tools = getAllToolDefinitions();
  const toolFaqs = tools.flatMap((tool) => tool.faq.map((faq) => ({ ...faq, tool: tool.name })));
  return (
    <div className="container-x py-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "FAQ", href: "/faq" }]} />
      <h1 className="section-title">Frequently Asked Questions</h1>
      <p className="mt-2 max-w-2xl text-sm text-surface-500 dark:text-surface-400">
        Everything you need to know about using UtilityHub.
      </p>

      <div className="mt-10 space-y-10">
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl font-semibold text-surface-900 dark:text-white">{section.title}</h2>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              {section.faqs.map((faq) => (
                <details key={faq.q} className="card p-5">
                  <summary className="cursor-pointer text-sm font-semibold text-surface-900 dark:text-white">{faq.q}</summary>
                  <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <section>
          <h2 className="text-xl font-semibold text-surface-900 dark:text-white">Tool-specific questions</h2>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {toolFaqs.map((faq) => (
              <details key={`${faq.tool}-${faq.q}`} className="card p-5">
                <summary className="cursor-pointer text-sm font-semibold text-surface-900 dark:text-white">
                  <span className="text-brand-600 dark:text-brand-400">{faq.tool}:</span> {faq.q}
                </summary>
                <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">{faq.a}</p>
                <Link href={`/tools/${tools.find((tool) => tool.name === faq.tool)?.slug}`} className="link mt-2 inline-block text-xs">Open tool →</Link>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
