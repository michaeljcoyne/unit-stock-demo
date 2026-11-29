import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/login/actions";
import { Nav } from "@/components/nav";
import { RoleHint } from "@/components/role-hint";
import { HeaderSessionSkeleton } from "@/components/skeletons";
import { ThemeToggle } from "@/components/theme-toggle";
import { initials, requireStaff, ROLE_LABELS, scopeLabel } from "@/lib/auth";

function Brand() {
  return (
    <Link
      href="/stock"
      aria-label="Unit Stock, go to the stock list"
      className="mr-auto flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
    >
      <span aria-hidden className="size-3 rounded-[3px] bg-accent" />
      <span className="text-[15px] font-bold tracking-[-0.01em]">
        Unit Stock
      </span>
      <span className="hidden border-l border-line pl-2.5 text-label text-ink3 wide:inline">
        Millbrook Furniture Outlet
      </span>
    </Link>
  );
}

/** Nav, theme and the signed-in user. Reads the session, so it streams in behind Suspense. */
async function HeaderSession() {
  const staff = await requireStaff();
  const role = ROLE_LABELS[staff.role];

  return (
    <>
      <RoleHint role={staff.role} />
      <Nav canReceive={staff.role !== "sales"} />
      <div className="flex shrink-0 items-center gap-3">
        <ThemeToggle compact />
        <form action={signOut}>
          <button
            type="submit"
            title="Sign out"
            aria-label={`Sign out ${staff.displayName}`}
            className="flex cursor-pointer items-center gap-2.5 text-right"
          >
            <span className="hidden flex-col leading-[1.2] wide:flex">
              <span className="text-label font-medium">
                {staff.displayName}
              </span>
              <span className="text-meta text-ink3">
                {role} · {scopeLabel(staff)}
              </span>
            </span>
            <span className="text-meta text-ink3 wide:hidden">{role}</span>
            <span className="flex size-8 items-center justify-center rounded-full bg-sunken text-meta font-semibold text-ink2">
              {initials(staff.displayName)}
            </span>
          </button>
        </form>
      </div>
    </>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-[60px] max-w-[1200px] flex-wrap items-center gap-x-5 gap-y-2 px-5 py-2.5">
          <Brand />
          <Suspense fallback={<HeaderSessionSkeleton />}>
            <HeaderSession />
          </Suspense>
        </div>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </>
  );
}
