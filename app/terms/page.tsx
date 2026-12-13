import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("Terms & Conditions", "The terms that govern your use of UtilityHub.", "/terms");

export default function TermsPage() {
  return (
    <div className="container-x py-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Terms & Conditions", href: "/terms" }]} />
      <div className="prose-uh mx-auto max-w-3xl">
        <h1 className="section-title">Terms & Conditions</h1>
        <p className="mt-2 text-xs text-surface-400">Last updated: {new Date().toISOString().slice(0, 10)}</p>

        <h2>1. Acceptance</h2>
        <p>By accessing or using UtilityHub you agree to these terms. If you do not agree, please do not use the platform.</p>

        <h2>2. Accounts</h2>
        <p>
          You must provide accurate information when creating an account and keep your password confidential. You are responsible for activity that occurs
          under your account. Tell us promptly if you believe your account has been compromised.
        </p>

        <h2>3. Acceptable use</h2>
        <ul>
          <li>Do not use the utilities to process unlawful content or to infringe anyone&apos;s rights.</li>
          <li>Do not attempt to bypass usage limits, rate limits or security controls.</li>
          <li>Do not upload malware, or use the platform to distribute harmful files.</li>
          <li>Do not scrape, reverse-engineer or overload the service in a way that degrades it for others.</li>
        </ul>

        <h2>4. Utilities and output</h2>
        <p>
          Utilities are provided &quot;as is&quot; without warranties of any kind. You are responsible for reviewing outputs before relying on them,
          especially for legal, financial, medical or safety-critical purposes. Where a tool processes files locally, the output depends on your browser and
          device.
        </p>

        <h2>5. Plans and billing</h2>
        <p>
          Free plans include the limits shown on the pricing page. Paid plans are billed monthly through our payment processor. You may cancel at any time;
          cancellation takes effect at the end of the current billing period. We may change prices with at least 30 days&apos; notice.
        </p>

        <h2>6. Intellectual property</h2>
        <p>
          You retain all rights to the files and content you process. UtilityHub, its design, code, text and branding are the property of UtilityHub and may
          not be copied or reused without permission.
        </p>

        <h2>7. Limitation of liability</h2>
        <p>
          To the maximum extent permitted by law, UtilityHub is not liable for indirect, incidental or consequential damages, or for loss of data, profits or
          business opportunities arising from your use of the platform.
        </p>

        <h2>8. Termination</h2>
        <p>
          We may suspend or terminate accounts that violate these terms. You may delete your account at any time from the security settings.
        </p>

        <h2>9. Changes</h2>
        <p>We may update these terms from time to time. Material changes will be announced in advance where practicable.</p>

        <h2>10. Contact</h2>
        <p>Questions about these terms can be sent to the support address listed on our contact page.</p>
      </div>
    </div>
  );
}
