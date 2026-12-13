"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Spinner } from "@/components/ui";
import { Field } from "@/components/ui";

class ApiError extends Error {
  code: string | null;
  constructor(message: string, code: string | null) {
    super(message);
    this.code = code;
  }
}

async function postJson(url: string, payload: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body?.success === false) {
    throw new ApiError(body?.error?.message || "Something went wrong. Please try again.", body?.error?.code || null);
  }
  return body;
}

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="card mx-auto w-full max-w-md p-6 sm:p-8">
      <h1 className="text-xl font-bold text-surface-900 dark:text-white">{title}</h1>
      <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">{subtitle}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}

function useAuthSubmit() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(url: string, payload: Record<string, unknown>, redirect: string) {
    setError(null);
    setBusy(true);
    try {
      await postJson(url, payload);
      router.push(redirect);
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { error, busy, submit, setError, setBusy };
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resend, setResend] = useState<{ status: "idle" | "sending" | "sent" | "error"; message?: string }>({ status: "idle" });

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setErrorCode(null);
    try {
      await postJson("/api/auth/login", { email, password });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Incorrect email or password.");
      setErrorCode(err instanceof ApiError ? err.code : null);
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    setResend({ status: "sending" });
    try {
      const body = await postJson("/api/auth/resend-verification", { email });
      setResend({ status: "sent", message: body?.message || "Verification email sent." });
    } catch (err) {
      setResend({ status: "error", message: err instanceof Error ? err.message : "Could not resend email." });
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to access your dashboard and saved tools.">
      <form onSubmit={onSubmit} className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}
        {errorCode === "EMAIL_NOT_VERIFIED" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
            <p>We need to verify your email address first.</p>
            {resend.status === "sent" ? (
              <p className="mt-1">{resend.message}</p>
            ) : (
              <button type="button" className="mt-2 font-medium underline" onClick={() => void resendVerification()} disabled={resend.status === "sending"}>
                {resend.status === "sending" ? "Sending…" : "Resend verification email"}
              </button>
            )}
            {resend.status === "error" ? <p className="mt-1 text-xs">{resend.message}</p> : null}
          </div>
        ) : null}
        <Field label="Email address">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" autoComplete="email" />
        </Field>
        <Field label="Password">
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="current-password" />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <Link href="/forgot-password" className="link">Forgot password?</Link>
        </div>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Spinner /> : null} Log in
        </button>
        <p className="text-center text-sm text-surface-500">
          Don&apos;t have an account? <Link href="/register" className="link">Create one</Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterForm() {
  const { error, busy, setBusy, setError } = useAuthSubmit();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [devLink, setDevLink] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body = await postJson("/api/auth/register", { fullName, email, password });
      setSuccess(true);
      if (body?.data?.devLink) setDevLink(body.data.devLink as string);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setBusy(false);
    }
  }

  if (success) {
    return (
      <AuthShell title="Check your inbox" subtitle="We sent you a verification link to activate your account.">
        <Alert tone="success">Account created for {email}. Please verify your email to finish setup.</Alert>
        {devLink ? (
          <div className="mt-4">
            <p className="mb-2 text-xs text-surface-400">Development mode: no email provider is configured, so use this link:</p>
            <Link href={devLink} className="btn-primary w-full">Verify email now</Link>
          </div>
        ) : null}
        <p className="mt-4 text-center text-sm text-surface-500">
          Already verified? <Link href="/login" className="link">Log in</Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="Start using every free utility right away.">
      <form onSubmit={onSubmit} className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Field label="Full name">
          <input required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} className="input" autoComplete="name" />
        </Field>
        <Field label="Email address">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" autoComplete="email" />
        </Field>
        <Field label="Password" hint="At least 8 characters with a letter and a number.">
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="new-password" />
        </Field>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Spinner /> : null} Create account
        </button>
        <p className="text-center text-sm text-surface-500">
          Already have an account? <Link href="/login" className="link">Log in</Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ForgotForm() {
  const { error, busy, setBusy, setError } = useAuthSubmit();
  const [email, setEmail] = useState("");
  const [devLink, setDevLink] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body = await postJson("/api/auth/forgot-password", { email });
      setSent(true);
      if (body?.data?.devLink) setDevLink(body.data.devLink as string);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <AuthShell title="Check your inbox" subtitle="If an account exists, a password reset link is on its way.">
        <Alert tone="success">Reset request received for {email}.</Alert>
        {devLink ? (
          <div className="mt-4">
            <p className="mb-2 text-xs text-surface-400">Development mode: no email provider is configured, so use this link:</p>
            <Link href={devLink} className="btn-primary w-full">Reset password now</Link>
          </div>
        ) : null}
        <p className="mt-4 text-center text-sm text-surface-500">
          Remembered it? <Link href="/login" className="link">Back to log in</Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we will send you a reset link.">
      <form onSubmit={onSubmit} className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Field label="Email address">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" autoComplete="email" />
        </Field>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Spinner /> : null} Send reset link
        </button>
        <p className="text-center text-sm text-surface-500">
          Remembered it? <Link href="/login" className="link">Back to log in</Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ResetForm({ token, invalidMessage }: { token: string; invalidMessage?: string }) {
  const { error, busy, submit, setError } = useAuthSubmit();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (invalidMessage) setError(invalidMessage);
  }, [invalidMessage, setError]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const ok = await submit("/api/auth/reset-password", { token, password }, "/login");
    if (ok) setDone(true);
  }

  if (done) {
    return (
      <AuthShell title="Password updated" subtitle="You can now log in with your new password.">
        <Alert tone="success">Your password has been changed.</Alert>
        <Link href="/login" className="btn-primary mt-4 w-full">Go to log in</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" subtitle={invalidMessage ? "This link is no longer valid." : "Your new password must be at least 8 characters."}>
      <form onSubmit={onSubmit} className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Field label="New password">
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="new-password" />
        </Field>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Spinner /> : null} Update password
        </button>
      </form>
    </AuthShell>
  );
}

export function VerifyEmail({ token, error: initialError }: { token: string; error?: string }) {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "success" | "error">(initialError ? "error" : "loading");
  const [message, setMessage] = useState(initialError || "");
  const [runId, setRunId] = useState(0);

  async function verify() {
    if (runId !== 0) return;
    setState("loading");
    try {
      const body = await postJson("/api/auth/verify-email", { token });
      setState("success");
      setMessage(body?.message || "Your email has been verified.");
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 1200);
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setRunId(1);
    }
  }

  return (
    <AuthShell title="Verify your email" subtitle="Activate your UtilityHub account.">
      {state === "loading" ? (
        <div className="flex items-center gap-2 text-sm text-surface-500"><Spinner /> Verifying your email…</div>
      ) : state === "success" ? (
        <Alert tone="success">{message} Redirecting to your dashboard…</Alert>
      ) : (
        <>
          <Alert tone="error">{message}</Alert>
          <button type="button" onClick={() => void verify()} className="btn-secondary mt-4 w-full">Try again</button>
          <Link href="/login" className="btn-ghost mt-2 w-full">Go to log in</Link>
        </>
      )}
    </AuthShell>
  );
}
