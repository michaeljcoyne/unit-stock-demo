import Link from "next/link";

/** "← Stock" at the top of a unit's page. */
export function BackToStock() {
  return (
    <Link
      href="/stock"
      className="-ml-1.5 inline-flex h-9 items-center self-start rounded-md pr-2.5 pl-1.5 font-medium text-ink2 hover:bg-sunken hover:text-ink"
    >
      ← Stock
    </Link>
  );
}
