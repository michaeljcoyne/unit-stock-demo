"use client";

import { useActionState } from "react";
import { signIn, type SignInState } from "@/app/login/actions";

const DEMOS = [
  { role: "manager", label: "Manager", hint: "All sites, cost and margin" },
  { role: "sales", label: "Sales", hint: "Millbrook store" },
  { role: "warehouse", label: "Warehouse", hint: "Receive and move" },
] as const;

const inputClass =
  "h-11 w-full rounded-md border border-line2 bg-surface px-3 text-ink outline-none focus:border-accent focus:ring-3 focus:ring-accent-soft";

function ErrorLine({ message }: { message: string }) {
  return (
    <p role="alert" className="text-label text-neg">
      {message}
    </p>
  );
}

/** Username and password, plus one-click demo sign-in per role. Both forms share one action. */
export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [state, formAction, pending] = useActionState<SignInState, FormData>(signIn, null);
  const credentialsError = state?.source === "credentials" ? state.error : notice;
  const demoError = state?.source === "demo" ? state.error : undefined;

  return (
    <>
      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1.5">
          <span className="text-label font-medium">Username</span>
          <input
            name="username"
            defaultValue={state?.username}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            placeholder="e.g. dana_okafor"
            aria-invalid={state?.source === "credentials" || undefined}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-label font-medium">Password</span>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={state?.source === "credentials" || undefined}
            className={inputClass}
          />
        </label>
        {credentialsError ? <ErrorLine message={credentialsError} /> : null}
        <button
          type="submit"
          disabled={pending}
          className="mt-1 h-11 cursor-pointer rounded-md bg-accent font-semibold text-accent-ink hover:brightness-108 disabled:cursor-wait disabled:opacity-70"
        >
          Sign in
        </button>
      </form>

      <div className="flex items-center gap-3 text-meta text-ink3">
        <span aria-hidden className="h-px flex-1 bg-line" />
        or explore with sample data
        <span aria-hidden className="h-px flex-1 bg-line" />
      </div>

      <form action={formAction} className="flex flex-col gap-2">
        <input type="hidden" name="next" value={next} />
        {DEMOS.map((demo) => (
          <button
            key={demo.role}
            type="submit"
            name="demo"
            value={demo.role}
            disabled={pending}
            className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-md border border-line2 bg-surface px-3.5 text-left font-medium text-ink hover:bg-sunken disabled:cursor-wait disabled:opacity-70"
          >
            <span>Try the demo as {demo.label}</span>
            <span className="text-meta font-normal text-ink3">{demo.hint}</span>
          </button>
        ))}
        {demoError ? <ErrorLine message={demoError} /> : null}
      </form>
    </>
  );
}
