import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { StockListSkeleton } from "@/components/skeletons";
import { StockFilters } from "@/components/stock-filters";
import { StockPending, StockResults } from "@/components/stock-pending";
import { StockTable } from "@/components/stock-table";
import { requireStaff, type StaffProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  countVisibleUnits,
  hasActiveFilters,
  listSites,
  listUnits,
  PAGE_SIZE,
  parseUnitFilters,
  type UnitFilters,
} from "@/lib/queries/units";

export const metadata: Metadata = { title: "Stock · Unit Stock" };

const buttonClass =
  "inline-flex h-11 items-center justify-center rounded-md px-4 font-semibold whitespace-nowrap";

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function pageHref(filters: UnitFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.search) params.set("q", filters.search);
  if (filters.site) params.set("site", String(filters.site));
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.condition) params.set("condition", filters.condition);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/stock?${query}` : "/stock";
}

function countLine(
  staff: StaffProfile,
  shown: number,
  visible: number,
  siteCount: number,
  filtered: boolean,
) {
  if (filtered) return `${shown} of ${plural(visible, "unit")}`;
  if (staff.role === "sales" && staff.site)
    return `${plural(visible, "unit")} at ${staff.site.name}`;
  return `${plural(visible, "unit")} across ${plural(siteCount, "site")}`;
}

function EmptyState({
  filters,
  visible,
}: {
  filters: UnitFilters;
  visible: number;
}) {
  const filtered = hasActiveFilters(filters);
  const none = visible === 0 && !filtered;
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line2 px-5 py-16 text-center">
      <span
        aria-hidden
        className="mb-2 size-10 rounded-full border border-line2"
      />
      <h2 className="text-heading font-semibold">
        {none ? "No units yet" : "No units match"}
      </h2>
      <p className="max-w-[420px] text-ink2">
        {none
          ? "Units show up here as soon as they are received."
          : filters.search
            ? `Nothing matches “${filters.search}” with these filters. Check the SKU, or widen the filters.`
            : "No units fit this combination of filters."}
      </p>
      {none ? null : (
        <Link
          href="/stock"
          className="mt-3 inline-flex h-10 items-center rounded-md border border-line2 bg-surface px-4 font-medium hover:bg-sunken"
        >
          Clear search and filters
        </Link>
      )}
    </div>
  );
}

function Pager({
  filters,
  page,
  pageCount,
  total,
}: {
  filters: UnitFilters;
  page: number;
  pageCount: number;
  total: number;
}) {
  if (pageCount <= 1) return null;
  const first = (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(total, page * PAGE_SIZE);
  const linkClass =
    "inline-flex h-10 items-center rounded-md border border-line2 bg-surface px-4 font-medium hover:bg-sunken";
  const offClass =
    "inline-flex h-10 items-center rounded-md border border-line px-4 text-ink3";
  return (
    <nav
      aria-label="Pages"
      className="flex items-center justify-between gap-3 text-ink2"
    >
      <span>
        {first}–{last} of {total}
      </span>
      <span className="flex gap-2">
        {page > 1 ? (
          <Link
            href={pageHref(filters, page - 1)}
            rel="prev"
            className={linkClass}
          >
            Previous
          </Link>
        ) : (
          <span aria-disabled className={offClass}>
            Previous
          </span>
        )}
        {page < pageCount ? (
          <Link
            href={pageHref(filters, page + 1)}
            rel="next"
            className={linkClass}
          >
            Next
          </Link>
        ) : (
          <span aria-disabled className={offClass}>
            Next
          </span>
        )}
      </span>
    </nav>
  );
}

async function StockContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await requireStaff();
  const filters = parseUnitFilters(await searchParams);
  const supabase = await createClient();
  const showCost = staff.role === "manager";

  const [sites, visible, result] = await Promise.all([
    listSites(supabase),
    countVisibleUnits(supabase),
    listUnits(supabase, filters, { withCost: showCost }),
  ]);
  const lockedSite = staff.role === "sales" ? staff.site : null;
  const filtered = hasActiveFilters(filters);

  return (
    <StockPending>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-title font-semibold">Stock</h1>
          <p className="mt-1 text-ink2">
            {countLine(staff, result.total, visible, sites.length, filtered)}
          </p>
        </div>
        {staff.role === "sales" ? null : (
          <Link
            href="/stock/receive"
            className={`${buttonClass} bg-accent text-accent-ink hover:brightness-108`}
          >
            Receive stock
          </Link>
        )}
      </div>

      <StockFilters filters={filters} sites={sites} lockedSite={lockedSite} />

      <StockResults>
        {result.rows.length === 0 ? (
          <EmptyState filters={filters} visible={visible} />
        ) : (
          <>
            <StockTable rows={result.rows} showCost={showCost} />
            <Pager
              filters={filters}
              page={result.page}
              pageCount={result.pageCount}
              total={result.total}
            />
          </>
        )}
      </StockResults>
    </StockPending>
  );
}

export default function StockPage({ searchParams }: PageProps<"/stock">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-5 pt-7 pb-16">
        <Suspense fallback={<StockListSkeleton />}>
          <StockContent searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
