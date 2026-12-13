import type { Metadata } from "next";
import { ToolIcon } from "@/components/icons";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { themeScript } from "@/lib/theme-script";
import { getSettings } from "@/lib/settings";
import { getSessionUser } from "@/lib/session";
import { getEntitlement, planBadge } from "@/lib/plans";
import { mainNav } from "@/lib/site";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSettings();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    title: {
      default: `${settings.site.name} — ${settings.site.tagline}`,
      template: `%s | ${settings.site.name}`,
    },
    description: settings.site.description,
    openGraph: {
      siteName: settings.site.name,
      title: `${settings.site.name} — ${settings.site.tagline}`,
      description: settings.site.description,
      type: "website",
    },
    robots: { index: true, follow: true },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = getSettings();
  const session = await getSessionUser();
  const user = session?.user ?? null;
  const entitlement = getEntitlement(user?.id ?? null);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript() }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <SiteHeader
          user={user ? { id: user.id, email: user.email, fullName: user.full_name, role: user.role, status: user.status, emailVerified: Boolean(user.email_verified), createdAt: user.created_at } : null}
          planName={planBadge(entitlement)}
          nav={mainNav}
          siteName={settings.site.name}
        />
        <div className="flex-1">
          {settings.site.maintenanceMode && user?.role !== "admin" ? (
            <div className="container-x flex flex-col items-center gap-4 py-24 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950">
                <ToolIcon name="Settings" className="h-7 w-7" />
              </span>
              <h1 className="text-2xl font-bold text-surface-900 dark:text-white">We&apos;ll be right back</h1>
              <p className="max-w-md text-sm text-surface-500 dark:text-surface-400">
                UtilityHub is undergoing scheduled maintenance. Please check back in a little while.
              </p>
            </div>
          ) : (
            children
          )}
        </div>
        <SiteFooter siteName={settings.site.name} tagline={settings.site.tagline} />
      </body>
    </html>
  );
}
