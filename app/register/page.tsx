import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/session";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("Create account", "Create a free UtilityHub account.", "/register");

export default async function RegisterPage() {
  const session = await getSessionUser();
  if (session) redirect("/dashboard");
  return (
    <div className="container-x flex justify-center py-16">
      <RegisterForm />
    </div>
  );
}
