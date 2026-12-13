import type { Metadata } from "next";
import { ResetForm } from "@/components/auth-forms";
import { pageMetadata } from "@/lib/seo";
import { Alert } from "@/components/ui";
import { consumeResetToken } from "@/lib/auth-actions";

export const metadata: Metadata = pageMetadata("Reset password", "Choose a new UtilityHub password.", "/reset-password");

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  if (!token) {
    return (
      <div className="container-x flex justify-center py-16">
        <div className="card w-full max-w-md p-6">
          <Alert tone="error">This password reset link is missing its token. Please request a new one.</Alert>
        </div>
      </div>
    );
  }
  const validity = consumeResetToken(token);
  return (
    <div className="container-x flex justify-center py-16">
      <div className="w-full max-w-md">
        <ResetForm token={token} invalidMessage={validity.ok ? undefined : validity.message} />
      </div>
    </div>
  );
}
