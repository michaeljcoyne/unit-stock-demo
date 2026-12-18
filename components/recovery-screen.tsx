"use client";

import Link from "next/link";

/**
 * What an error boundary shows when a data load fails: one plain sentence, a way to retry (Next's `retry`, which re-fetches the server data, not `reset`) and a way
 * back to the stock list. Never the error's own text, which can name the database.
 */
export function RecoveryScreen({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-5 pt-5 pb-16">
      <div
        role="alert"
        className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line2 px-5 py-16 text-center"
      >
        <span aria-hidden className="mb-2 size-10 rounded-full border border-line2" />
        <h1 className="text-heading font-semibold">Something went wrong</h1>
        <p className="max-w-[420px] text-ink2">We could not load this page. Try again, or go back to the stock list.</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={retry}
            className="inline-flex h-11 cursor-pointer items-center rounded-md bg-accent px-5 font-semibold text-accent-ink hover:brightness-108 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Try again
          </button>
          <Link
            href="/stock"
            className="inline-flex h-11 items-center rounded-md border border-line2 bg-surface px-5 font-medium text-ink hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Go to stock
          </Link>
        </div>
      </div>
    </main>
  );
}
