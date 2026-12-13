import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VerifyEmail } from "@/components/auth-forms";
import { pageMetadata } from "@/lib/seo";
import { Alert } from "@/components/ui";
import { verifyEmailToken } from "@/lib/auth-actions";

export const metadata: Metadata = pageMetadata("Verify email", "Verify your UtilityHub email address.", "/verify-email");

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  if (params.verified === "1") {
    redirect("/login?verified=1");
  }
  if (!token) {
    return (
      <div className="container-x flex justify-center py-16">
        <div className="card w-full max-w-md p-6">
          <Alert tone="error">This verification link is missing its token. Please check the link in your email.</Alert>
        </div>
      </div>
    );
  }

  const result = await verifyEmailToken(token);
  if (result.ok) {
    redirect("/login?verified=1");
  }
  if (result.alreadyVerified) {
    redirect("/login?verified=1");
  }

  return (
    <div className="container-x flex justify-center py-16">
      <div className="w-full max-w-md">
        <VerifyEmail token={token} error={result.message} />
      </div>
    </div>
  );
}
