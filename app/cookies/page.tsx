import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("Cookie Policy", "How UtilityHub uses cookies and similar technologies.", "/cookies");

const cookies = [
  { name: "uh_session", type: "Essential", duration: "Up to 7 days", purpose: "Keeps you logged in and secures your session." },
  { name: "uh-theme", type: "Preference", duration: "1 year", purpose: "Remembers whether you prefer light or dark mode." },
];

export default function CookiesPage() {
  return (
    <div className="container-x py-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Cookie Policy", href: "/cookies" }]} />
      <div className="prose-uh mx-auto max-w-3xl">
        <h1 className="section-title">Cookie Policy</h1>
        <p className="mt-2 text-xs text-surface-400">Last updated: {new Date().toISOString().slice(0, 10)}</p>

        <h2>What are cookies?</h2>
        <p>Cookies are small text files stored on your device. They help websites remember preferences and keep sessions secure.</p>

        <h2> Cookies we use</h2>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-50 text-left text-xs uppercase tracking-wide text-surface-400 dark:bg-surface-900">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Duration</th>
                <th className="px-4 py-3 font-medium">Purpose</th>
              </tr>
            </thead>
            <tbody>
              {cookies.map((cookie) => (
                <tr key={cookie.name} className="border-t border-surface-100 dark:border-surface-800/60">
                  <td className="px-4 py-3 font-mono text-xs">{cookie.name}</td>
                  <td className="px-4 py-3">{cookie.type}</td>
                  <td className="px-4 py-3">{cookie.duration}</td>
                  <td className="px-4 py-3">{cookie.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2>What we do not use</h2>
        <p>We do not use advertising trackers, third-party analytics cookies or cross-site tracking technologies.</p>

        <h2>Managing cookies</h2>
        <p>
          You can block or delete cookies in your browser settings. Blocking the session cookie will sign you out; blocking the theme cookie simply resets
          your appearance preference.
        </p>
      </div>
    </div>
  );
}
