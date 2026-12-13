"use client";

import { useEffect } from "react";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-x flex flex-col items-center gap-5 py-24 text-center">
      <h1 className="text-3xl font-bold text-surface-900 dark:text-white">Something went wrong</h1>
      <p className="max-w-md text-sm text-surface-500 dark:text-surface-400">
        An unexpected error occurred while rendering this page. Please try again.
      </p>
      <button type="button" onClick={reset} className="btn-primary">
        Try again
      </button>
    </div>
  );
}
