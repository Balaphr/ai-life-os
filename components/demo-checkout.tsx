"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert, Spinner } from "@/components/ui";
import { ToolIcon } from "@/components/icons";

export function DemoCheckout({ planSlug, planName, price }: { planSlug: string; planName: string; price: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState({ number: "4242 4242 4242 4242", expiry: "12/34", cvc: "123" });

  async function pay(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/checkout/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planSlug }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || body?.success === false) throw new Error(body?.error?.message || "Could not complete checkout.");
      router.push("/dashboard?checkout=success");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete checkout.");
      setBusy(false);
    }
  }

  return (
    <div className="card mx-auto w-full max-w-lg p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
          <ToolIcon name="CreditCard" className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-lg font-bold text-surface-900 dark:text-white">Demo checkout</h1>
          <p className="text-xs text-surface-400">Stripe is not configured, so this is a simulated payment.</p>
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-surface-200 p-4 dark:border-surface-700">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-surface-700 dark:text-surface-200">{planName} plan</span>
          <span className="text-lg font-bold text-surface-900 dark:text-white">${price}/month</span>
        </div>
      </div>

      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}

      <form onSubmit={pay} className="mt-5 space-y-3">
        <div>
          <label className="label">Card number</label>
          <input required value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} className="input font-mono" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Expiry</label>
            <input required value={card.expiry} onChange={(e) => setCard({ ...card, expiry: e.target.value })} className="input font-mono" />
          </div>
          <div>
            <label className="label">CVC</label>
            <input required value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value })} className="input font-mono" />
          </div>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? <Spinner /> : null} Pay ${price} (demo)
        </button>
      </form>
      <p className="mt-3 text-center text-xs text-surface-400">No real charge is made. Configure Stripe keys to enable live payments.</p>
    </div>
  );
}
