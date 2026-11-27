"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/stock", label: "Stock", receive: false },
  { href: "/stock/receive", label: "Receive", receive: true },
] as const;

/** Main nav. Receive is listed only for roles that may receive; the database enforces it anyway. */
export function Nav({ canReceive }: { canReceive: boolean }) {
  const pathname = usePathname();
  const active = pathname.startsWith("/stock/receive") ? "/stock/receive" : "/stock";

  return (
    <nav
      aria-label="Main"
      className="order-3 -ml-3 flex basis-full gap-0.5 wide:order-none wide:ml-0 wide:min-w-0 wide:flex-1 wide:basis-auto"
    >
      {ITEMS.filter((item) => canReceive || !item.receive).map((item) => {
        const current = item.href === active;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current ? "page" : undefined}
            className={`flex h-9 items-center rounded-md px-3 font-medium ${
              current ? "bg-sunken text-ink" : "text-ink2 hover:text-ink"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
