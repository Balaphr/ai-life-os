import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ContactForm } from "@/components/contact-form";
import { getSettings } from "@/lib/settings";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("Contact Us", "Get in touch with the UtilityHub team.", "/contact");

export default function ContactPage() {
  const settings = getSettings();
  return (
    <div className="container-x py-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Contact Us", href: "/contact" }]} />
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          <h1 className="section-title">Contact Us</h1>
          <p className="mt-2 max-w-xl text-sm text-surface-500 dark:text-surface-400">
            Questions, feedback, bug reports or partnership ideas — we would love to hear from you.
          </p>
          <div className="card mt-6 p-5 sm:p-6">
            <ContactForm />
          </div>
        </div>
        <aside className="space-y-4">
          <div className="card p-5">
            <h2 className="font-semibold text-surface-900 dark:text-white">Email</h2>
            <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">{settings.site.supportEmail}</p>
            <p className="mt-3 text-xs text-surface-400">We usually reply within two business days.</p>
          </div>
          <div className="card p-5">
            <h2 className="font-semibold text-surface-900 dark:text-white">Support hours</h2>
            <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">Monday to Friday, 9:00 – 18:00 UTC</p>
          </div>
          <div className="card p-5">
            <h2 className="font-semibold text-surface-900 dark:text-white">Before you write</h2>
            <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">
              Check the <a href="/faq" className="link">FAQ</a> — many questions about accounts, billing and privacy are answered there.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
