import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { safeNextPath } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in · Unit Stock" };

const NOTICES: Record<string, string> = {
  "no-profile": "That account has no staff profile. Ask a manager to set one up.",
};

/** Reads the query string, so it renders behind Suspense; the fallback is the same form without it. */
async function LoginFormFromQuery({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next, reason } = await searchParams;
  const notice = typeof reason === "string" ? NOTICES[reason] : undefined;
  return <LoginForm next={safeNextPath(next)} notice={notice} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex justify-end px-5 pt-4">
        <ThemeToggle />
      </div>
      <main className="flex flex-1 items-center justify-center px-5 pt-6 pb-14">
        <div className="flex w-full max-w-[380px] flex-col gap-7">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="size-3.5 rounded-sm bg-accent" />
              <span className="text-base font-bold tracking-[-0.01em]">Unit Stock</span>
            </div>
            <h1 className="mt-5 text-title font-semibold">Sign in</h1>
            <p className="text-ink2">Millbrook Furniture Outlet, staff only</p>
          </div>
          <Suspense fallback={<LoginForm next="/stock" />}>
            <LoginFormFromQuery searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
