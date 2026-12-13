import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/session";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("Log in", "Log in to your UtilityHub account.", "/login");

export default async function LoginPage() {
  const session = await getSessionUser();
  if (session) redirect("/dashboard");
  return (
    <div className="container-x flex justify-center py-16">
      <LoginForm />
    </div>
  );
}
