import type { Metadata } from "next";
import { DashboardClient } from "@/components/dashboard-client";
import { getSessionUser, toPublicUser } from "@/lib/session";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("Dashboard", "Manage your UtilityHub usage, subscription, saved tools and account settings.", "/dashboard");

export default async function DashboardPage() {
  const session = await getSessionUser();
  if (!session) return null;
  return (
    <div className="container-x py-10">
      <DashboardClient user={toPublicUser(session.user)} />
    </div>
  );
}
