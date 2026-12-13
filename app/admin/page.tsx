import type { Metadata } from "next";
import { AdminClient } from "@/components/admin-client";
import { getSessionUser } from "@/lib/session";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("Admin dashboard", "Manage UtilityHub users, tools, subscriptions and settings.", "/admin", {
  robots: { index: false, follow: false },
});

export default async function AdminPage() {
  const session = await getSessionUser();
  if (!session || session.user.role !== "admin") return null;
  return (
    <div className="container-x py-10">
      <AdminClient adminEmail={session.user.email} />
    </div>
  );
}
