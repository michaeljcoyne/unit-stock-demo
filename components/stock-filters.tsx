"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useStockPending } from "@/components/stock-pending";
import {
  CONDITION_LABELS,
  STATUS_LABELS,
  UNIT_CATEGORIES,
  UNIT_CONDITIONS,
  UNIT_STATUSES,
  type SiteOption,
  type UnitFilters,
} from "@/lib/queries/units";

const controlClass =
  "h-11 min-w-0 rounded-md border border-line2 bg-surface px-3 text-ink outline-none focus:border-accent focus:ring-3 focus:ring-accent-soft disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink2";

function fromFilters(filters: UnitFilters) {
  return {
    q: filters.search,
    site: filters.site ? String(filters.site) : "",
    status: filters.status ?? "",
    category: filters.category ?? "",
    condition: filters.condition ?? "",
  };
}

/**
 * Search box and the four selects. They live in the URL: changing a select, or pausing while
 * typing, replaces the search params, and the server component re-renders. Without JavaScript
 * the form still submits as a plain GET with Enter. A site fixed by `lockedSite` (sales) is shown
 * but not editable; row-level security limits what they see either way. The controls follow the
 * URL: when the search params change by any route (Back, a Clear link, the header's Stock link)
 * they are reset from `filters`, except the search box while it has focus, so typing is not
 * overwritten mid-debounce. The URL update runs in the transition `StockPending` shares, so the
 * results under the filters show it is loading.
 */
export function StockFilters({
  filters,
  sites,
  lockedSite,
}: {
  filters: UnitFilters;
  sites: SiteOption[];
  lockedSite: SiteOption | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { startTransition } = useStockPending();
  const [values, setValues] = useState(() => fromFilters(filters));
  const incoming = fromFilters(filters);
  const incomingKey = JSON.stringify(incoming);
  const [seenKey, setSeenKey] = useState(incomingKey);
  const [searchFocused, setSearchFocused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const categories = filters.category && !(UNIT_CATEGORIES as readonly string[]).includes(filters.category)
    ? [...UNIT_CATEGORIES, filters.category]
    : UNIT_CATEGORIES;

  if (seenKey !== incomingKey) {
    setSeenKey(incomingKey);
    setValues(searchFocused ? { ...incoming, q: values.q } : incoming);
  }

  function set(name: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function apply(form: HTMLFormElement) {
    clearTimeout(timer.current);
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      if (typeof value === "string" && value.trim() !== "") params.set(key, value.trim());
    }
    const query = params.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  }

  return (
    <form
      method="get"
      action={pathname}
      role="search"
      aria-label="Filter stock"
      onSubmit={(event) => {
        event.preventDefault();
        apply(event.currentTarget);
      }}
      onChange={(event) => {
        const form = event.currentTarget;
        if (event.target instanceof HTMLInputElement) {
          clearTimeout(timer.current);
          timer.current = setTimeout(() => apply(form), 300);
        } else {
          apply(form);
        }
      }}
      className="grid grid-cols-2 gap-3 wide:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]"
    >
      <input
        type="search"
        name="q"
        value={values.q}
        onChange={(event) => set("q", event.target.value)}
        onFocus={() => setSearchFocused(true)}
        onBlur={() => setSearchFocused(false)}
        placeholder="Search by SKU, item or category"
        aria-label="Search by SKU, item or category"
        autoComplete="off"
        maxLength={60}
        className={`${controlClass} col-span-2 wide:col-span-1`}
      />
      {lockedSite ? (
        <select aria-label="Site" disabled value={lockedSite.id} className={controlClass}>
          <option value={lockedSite.id}>{lockedSite.name}</option>
        </select>
      ) : (
        <select name="site" aria-label="Site" value={values.site}
          onChange={(event) => set("site", event.target.value)} className={controlClass}>
          <option value="">All sites</option>
          {sites.map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </select>
      )}
      <select name="status" aria-label="Status" value={values.status}
          onChange={(event) => set("status", event.target.value)} className={controlClass}>
        <option value="">Any status</option>
        {UNIT_STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      <select name="category" aria-label="Category" value={values.category}
          onChange={(event) => set("category", event.target.value)} className={controlClass}>
        <option value="">All categories</option>
        {categories.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>
      <select name="condition" aria-label="Condition" value={values.condition}
          onChange={(event) => set("condition", event.target.value)} className={controlClass}>
        <option value="">Any condition</option>
        {UNIT_CONDITIONS.map((condition) => (
          <option key={condition} value={condition}>
            {CONDITION_LABELS[condition]}
          </option>
        ))}
      </select>
    </form>
  );
}
