import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/session";
import { pageMetadata } from "@/lib/seo";
import { Alert } from "@/components/ui";

export const metadata: Metadata = pageMetadata("Log in", "Log in to your UtilityHub account.", "/login");

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSessionUser();
  if (session) redirect("/dashboard");
  const params = await searchParams;
  const verified = params.verified === "1";
  return (
    <div className="container-x flex justify-center py-16">
      <div className="w-full max-w-md">
        {verified ? (
          <div className="mb-4">
            <Alert tone="success">
              Your email address is verified. Log in below to start using your account.
            </Alert>
          </div>
        ) : null}
        <LoginForm />
      </div>
    </div>
  );
}
