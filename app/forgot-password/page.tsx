import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth-forms";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("Forgot password", "Reset your UtilityHub password.", "/forgot-password");

export default function ForgotPasswordPage() {
  return (
    <div className="container-x flex justify-center py-16">
      <ForgotForm />
    </div>
  );
}
