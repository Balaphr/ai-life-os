import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = pageMetadata("Privacy Policy", "How UtilityHub collects, uses and protects your personal information.", "/privacy");

export default function PrivacyPage() {
  const settings = getSettings();
  return (
    <div className="container-x py-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Privacy Policy", href: "/privacy" }]} />
      <div className="prose-uh mx-auto max-w-3xl">
        <h1 className="section-title">Privacy Policy</h1>
        <p className="mt-2 text-xs text-surface-400">Last updated: {new Date().toISOString().slice(0, 10)}</p>

        <h2>1. Overview</h2>
        <p>
          {settings.site.name} ("we", "our") operates the {settings.site.name} platform. This policy explains what personal information we collect, why we
          collect it, how long we keep it and the rights you have over it. We design our utilities so that file processing happens on your device wherever
          technically practical.
        </p>

        <h2>2. Information we collect</h2>
        <ul>
          <li><strong>Account information:</strong> your name, email address and password hash when you register.</li>
          <li><strong>Usage information:</strong> the tool used, the action performed, timestamps and aggregate counts. We do not log the contents of your uploaded files.</li>
          <li><strong>Technical information:</strong> IP address, browser type, device type and session identifiers used for security and rate limiting.</li>
          <li><strong>Billing information:</strong> subscription status and transaction references. Card details are handled by our payment processor and are never stored on our servers.</li>
          <li><strong>Contact messages:</strong> the content of messages you send through our contact form.</li>
        </ul>

        <h2>3. How we use information</h2>
        <ul>
          <li>To provide and improve the utilities, enforce plan limits and prevent abuse.</li>
          <li>To authenticate your account, keep sessions secure and detect suspicious activity.</li>
          <li>To process subscriptions and communicate about your account.</li>
          <li>To respond to support requests and remember your preferences such as theme.</li>
        </ul>

        <h2>4. File processing and retention</h2>
        <p>
          Most utilities run entirely in your browser; files never leave your device. Where optional server-side processing is used, uploaded files are stored
          under a random, unguessable identifier, returned only to the requesting account, and automatically deleted within one hour (maximum 24 hours). We do
          not use your files to train models or for advertising.
        </p>

        <h2>5. Cookies</h2>
        <p>
          We use a single HTTP-only, SameSite session cookie to keep you logged in. We also store a local preference for light or dark theme in your browser.
          We do not use third-party advertising trackers. See our Cookie Policy for details.
        </p>

        <h2>6. Data sharing</h2>
        <p>
          We share personal data only with service providers that help us operate the platform — authentication, payment processing, email delivery and hosting —
          and only to the extent necessary. We do not sell personal data.
        </p>

        <h2>7. Retention</h2>
        <p>
          Account data is kept while your account is active. Usage logs are retained for a limited period appropriate to your plan. Temporary processing files
          are deleted automatically within one hour. When you delete your account, we remove or anonymise your personal data within 30 days, except where we
          are legally required to retain records.
        </p>

        <h2>8. Your rights</h2>
        <ul>
          <li>Access, correct or export the personal data associated with your account.</li>
          <li>Delete your account and the personal data it contains at any time.</li>
          <li>Object to or restrict certain processing, and lodge a complaint with your local supervisory authority.</li>
        </ul>

        <h2>9. Security</h2>
        <p>
          We use HTTPS, salted scrypt password hashing, HTTP-only cookies, rate limiting, server-side authorization and automated temporary-file cleanup.
          No method of transmission or storage is completely secure, but we work to protect your information at every layer.
        </p>

        <h2>10. Contact</h2>
        <p>
          For privacy questions or requests, contact <a className="link" href={`mailto:${settings.site.supportEmail}`}>{settings.site.supportEmail}</a>.
        </p>
      </div>
    </div>
  );
}
